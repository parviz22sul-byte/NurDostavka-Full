/**
 * Telegram bot #1 — courier registration ("Нур Курьер — Регистрация").
 *
 * Two surfaces in one function:
 *
 * 1. Telegram webhook (guarded by the X-Telegram-Bot-Api-Secret-Token header,
 *    derived from REG_BOT_TOKEN): a per-user state machine collects
 *    language → phone (live contact) → WhatsApp → full name → transport
 *    (with photos) → passport front/back + selfie, uploads every photo to the
 *    PRIVATE "courier-docs" Storage bucket and creates an application record
 *    (collection "courier_applications"). The admin chat gets a card with
 *    Approve/Reject buttons.
 *
 * 2. Internal admin endpoints (guarded by x-internal-key, derived from the
 *    service role key) — the canonical account-creation logic, also called by
 *    the web admin panel:
 *      - internal_approve      { appId, adminName }
 *      - internal_reject       { appId, reason, adminName }
 *      - internal_new_password { userId, adminName }
 *
 * Passwords are 6 digits, stored ONLY as PBKDF2-SHA256 hashes (pwdSalt/pwdHash
 * on the user record) — never logged, never returned to the bot chats of
 * regular users, only to the approving admin and the courier himself.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-telegram-bot-api-secret-token, x-internal-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const BUCKET = "courier-docs";
const PBKDF2_ITERATIONS = 100_000;

type Data = Record<string, unknown>;
type Supabase = ReturnType<typeof createClient>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

async function sha256Hex(s: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function generatePassword(): string {
  return String(100000 + Math.floor(Math.random() * 900000));
}

function randomSaltHex(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return toHex(bytes.buffer);
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS }, key, 256);
  return toHex(bits);
}

// ---------- Telegram helpers ----------

type TgChat = number | string;

async function tg(token: string, method: string, payload: Data): Promise<Data | null> {
  if (!token) return null;
  try {
    const resp = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const j = await resp.json() as { ok: boolean; result?: Data };
    return j.ok ? j.result ?? {} : null;
  } catch {
    return null;
  }
}

async function tgFileBytes(token: string, fileId: string): Promise<{ bytes: Uint8Array; mime: string } | null> {
  try {
    const meta = await tg(token, "getFile", { file_id: fileId });
    const filePath = meta ? String(meta.file_path ?? "") : "";
    if (!filePath) return null;
    const resp = await fetch(`https://api.telegram.org/file/bot${token}/${filePath}`);
    if (!resp.ok) return null;
    const bytes = new Uint8Array(await resp.arrayBuffer());
    const mime = filePath.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
    return { bytes, mime };
  } catch {
    return null;
  }
}

// ---------- Storage helpers ----------

async function ensureBucket(supabase: Supabase): Promise<void> {
  const { data } = await supabase.storage.getBucket(BUCKET);
  if (!data) {
    await supabase.storage.createBucket(BUCKET, { public: false, fileSizeLimit: 15_000_000 });
  }
}

async function uploadPhoto(supabase: Supabase, path: string, bytes: Uint8Array, mime: string): Promise<boolean> {
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, { contentType: mime, upsert: true });
  if (error) {
    console.error("storage upload failed:", path, error.message);
    return false;
  }
  return true;
}

// ---------- Record helpers ----------

function normalizePhone(phone: string): string {
  return (phone ?? "").replace(/\D/g, "").slice(-9);
}

async function readRecord(supabase: Supabase, collection: string, recordId: string): Promise<Data | null> {
  const { data } = await supabase
    .from("records")
    .select("data")
    .eq("collection", collection)
    .eq("record_id", recordId)
    .maybeSingle();
  return (data?.data ?? null) as Data | null;
}

async function pushRecord(supabase: Supabase, collection: string, recordId: string, record: Data, now: number): Promise<void> {
  const resp = await fetch(`${Deno.env.get("SUPABASE_URL")!}/rest/v1/rpc/sync_push`, {
    method: "POST",
    headers: {
      apikey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
      Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ p_collection: collection, p_record_id: recordId, p_client_updated_at: now, p_data: record }),
  });
  if (!resp.ok) throw new Error(`sync_push failed: ${resp.status} ${await resp.text()}`);
}

async function addLog(supabase: Supabase, action: string, by: string, details: string, now: number): Promise<void> {
  const id = crypto.randomUUID();
  await pushRecord(supabase, "access_log", id, { id, action, by, details, timestamp: now }, now);
}

function adminAllowlist(): string[] {
  return (Deno.env.get("ADMIN_TELEGRAM_ID") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
}

// ---------- Bot texts ----------

type Lang = "ru";

const TEXT: Record<Lang, Record<string, string>> = {
  ru: {
    ask_phone: "📱 Поделитесь контактом — нажмите кнопку ниже.\nЭто должен быть ВАШ живой контакт Telegram (номер телефона, к которому привязан ваш Telegram).",
    phone_btn: "📞 Поделиться контактом",
    phone_taken: "⚠️ Этот номер уже зарегистрирован как курьер. Войдите в приложении «Нур Курьер» по телефону и паролю. Если забыли пароль — в приложении есть «Забыли пароль?»",
    ask_whatsapp: "💬 Отправьте номер WhatsApp (например +992 90 123 45 67).\nИли /cancel чтобы прервать.",
    bad_whatsapp: "⚠️ Некорректный номер. Пример: +992 90 123 45 67",
    ask_name: "👤 Введите ФИО полностью (например: Каримов Фаррух Азизович).\nИли /cancel чтобы прервать.",
    bad_name: "⚠️ Введите как минимум имя и фамилию (2 слова).",
    ask_transport: "🚚 Выберите способ доставки:",
    tr_walk: "🚶 Пешком",
    tr_bike: "🚲 Велосипед",
    tr_moto: "🏍 Мотоцикл / Скутер",
    tr_auto: "🚗 Автомобиль",
    ask_transport_photo: (n: number, total: number) => `📸 Отправьте фото вашего транспорта (${n} из ${total}).`,
    ask_transport_photo_auto: "📸 Отправьте фото автомобиля (вид спереди).",
    bad_photo: "⚠️ Пожалуйста, отправьте ФОТО (сделайте снимок и отправьте как фото, не как файл).",
    photo_saved: (n: number, total: number) => `✅ Фото ${n} из ${total} получено.`,
    ask_passport_front: "🛂 Отправьте фото ПЕРВОЙ страницы паспорта (с фото).",
    ask_passport_back: "🛂 Отправьте фото страницы паспорта с пропиской\n(или нажмите «Пропустить», если её нет).",
    skip_btn: "⏭ Пропустить",
    ask_selfie: "🤳 Отправьте СЕЛФИ с паспортом в руке (лицо + паспорт в кадре).",
    submitted: "🎉 Заявка отправлена!\n\nАдминистратор проверит документы и пришлёт сюда логин и пароль для входа в приложение «Нур Курьер».\n\nОбычно это занимает немного времени. Вы получите сообщение здесь.",
    pending: "⏳ Ваша заявка уже на рассмотрении. Дождитесь одобрения — логин и пароль придут сюда.",
    canceled: "Регистрация прервана. Отправьте /start чтобы начать заново.",
    approved_msg: (phone: string, pass: string) => `✅ Ваш аккаунт курьера одобрен!\n\n📱 Телефон для входа: ${phone}\n🔑 Пароль: ${pass}\n\nВойдите в приложении «Нур Курьер». Никому не передавайте пароль.`,
    approved_msg_nopass: "✅ Ваш аккаунт курьера одобрен! Логин и пароль придут отдельным сообщением.",
    rejected_msg: (reason: string) => `❌ Ваша заявка отклонена.\nПричина: ${reason}\n\nВы можете пройти регистрацию заново — отправьте /start.`,
    new_pass_msg: (pass: string) => `🔑 Ваш пароль обновлён администратором.\n\nНовый пароль: ${pass}\n\nСтарый пароль больше не действует. Никому не передавайте его.`,
    start_over: "🔄 Начинаем регистрацию заново.",
  },
};

const TRANSPORT_PHOTO_COUNT: Record<string, number> = { WALK: 0, BIKE: 3, MOTO: 3, AUTO: 2 };

function txt(lang: Lang, key: string, ...args: number[]): string {
  const dict = TEXT[lang] ?? TEXT.ru;
  const val = (dict as Record<string, string | ((...n: number[]) => string)>)[key];
  if (typeof val === "function") return val(...args);
  return typeof val === "string" ? val : key;
}

// ---------- Canonical account lifecycle (shared with the web admin panel) ----------

async function nextCourierCode(supabase: Supabase): Promise<string> {
  const { data } = await supabase
    .from("records")
    .select("data")
    .eq("collection", "users");
  const rows = (data ?? []) as { data: Data }[];
  let max = 0;
  for (const r of rows) {
    const code = String((r.data as Data)?.courierCode ?? "").replace(/\D/g, "");
    if (code) max = Math.max(max, parseInt(code, 10));
  }
  return `К-${String(max + 1).padStart(4, "0")}`;
}

/** REG_BOT_TOKEN comes from the secret store; the bot_secrets table is the fallback
 *  (server-side only: revoked from anon/authenticated, readable by service role). */
let regBotTokenCache: string | null = null;
async function getRegBotToken(supabase: Supabase): Promise<string> {
  if (regBotTokenCache) return regBotTokenCache;
  const env = Deno.env.get("REG_BOT_TOKEN") ?? "";
  if (env) { regBotTokenCache = env; return env; }
  try {
    const { data } = await supabase
      .from("bot_secrets")
      .select("value")
      .eq("key", "REG_BOT_TOKEN")
      .maybeSingle();
    regBotTokenCache = String((data as Data | null)?.value ?? "");
  } catch {
    regBotTokenCache = "";
  }
  return regBotTokenCache;
}

async function notifyCourier(
  supabase: Supabase,
  tgUserId: number,
  lang: Lang,
  text: string,
): Promise<void> {
  const token = await getRegBotToken(supabase);
  if (!token || !tgUserId) return;
  await tg(token, "sendMessage", { chat_id: tgUserId, text, parse_mode: "HTML" });
  void supabase;
}

async function approveApplication(supabase: Supabase, appId: string, adminName: string): Promise<Data> {
  const now = Date.now();
  const app = await readRecord(supabase, "courier_applications", appId);
  if (!app) return { ok: false, error: "application_not_found" };
  if (app.status !== "PENDING") return { ok: false, error: "already_reviewed" };

  const phone9 = normalizePhone(String(app.phone ?? ""));
  if (phone9.length !== 9) return { ok: false, error: "bad_application" };

  // The same phone must not already be a courier.
  const { data: users } = await supabase.from("records").select("record_id, data").eq("collection", "users");
  for (const row of (users ?? []) as { record_id: string; data: Data }[]) {
    const d = (row.data ?? {}) as Data;
    if (d.role === "COURIER" && d.deleted !== true && normalizePhone(String(d.phone ?? "")) === phone9) {
      return { ok: false, error: "phone_taken" };
    }
  }

  const password = generatePassword();
  const salt = randomSaltHex();
  const hash = await hashPassword(password, salt);
  const lang = "RU" as string;
  const photos = (app.photos ?? {}) as Data;
  const userId = `courier-${crypto.randomUUID().slice(0, 8)}`;
  const courierCode = await nextCourierCode(supabase);

  const user: Data = {
    id: userId,
    role: "COURIER",
    name: String(app.name ?? ""),
    phone: `+992${phone9}`,
    passcode: "",
    language: lang,
    whatsapp: String(app.whatsapp ?? ""),
    telegram: String(app.tgUsername ?? ""),
    transportType: String(app.transport ?? "WALK"),
    verification: "APPROVED",
    online: false,
    lastActiveAt: 0,
    balance: 0,
    debt: 0,
    rating: 5.0,
    pwdSalt: salt,
    pwdHash: hash,
    courierCode,
    tgUserId: Number(app.tgId ?? 0),
    docPassportFront: String(photos.passportFront ?? ""),
    docPassportBack: String(photos.passportBack ?? ""),
    docSelfie: String(photos.selfie ?? ""),
    docTransport: photos.transport ?? [],
    createdAt: now,
  };
  await pushRecord(supabase, "users", userId, user, now);

  const reviewed: Data = { ...app, status: "APPROVED", reviewedAt: now, reviewedBy: adminName, userId, courierCode };
  await pushRecord(supabase, "courier_applications", appId, reviewed, now);
  await addLog(supabase, "account_created", adminName, `${courierCode} +992${phone9}`, now);

  const phoneDisplay = `+992 ${phone9.slice(0, 2)} ${phone9.slice(2, 5)} ${phone9.slice(5, 7)} ${phone9.slice(7)}`;
  await notifyCourier(
    supabase,
    Number(app.tgId ?? 0),
    "ru" as Lang,
    `${txt("ru", "approved_msg", phoneDisplay, password)}\n\n${courierCode}`,
  );
  return { ok: true, password, courierCode, userId };
}

async function rejectApplication(supabase: Supabase, appId: string, reason: string, adminName: string): Promise<Data> {
  const now = Date.now();
  const app = await readRecord(supabase, "courier_applications", appId);
  if (!app) return { ok: false, error: "application_not_found" };
  if (app.status !== "PENDING") return { ok: false, error: "already_reviewed" };

  await pushRecord(supabase, "courier_applications", appId, {
    ...app, status: "REJECTED", rejectReason: reason, reviewedAt: now, reviewedBy: adminName,
  }, now);
  await addLog(supabase, "application_rejected", adminName, `${appId}: ${reason}`, now);

  await notifyCourier(supabase, Number(app.tgId ?? 0), "ru" as Lang, txt("ru", "rejected_msg", reason || "—"));
  return { ok: true };
}

async function resetPassword(supabase: Supabase, userId: string, adminName: string): Promise<Data> {
  const now = Date.now();
  const user = await readRecord(supabase, "users", userId);
  if (!user) return { ok: false, error: "user_not_found" };

  const password = generatePassword();
  const salt = randomSaltHex();
  const hash = await hashPassword(password, salt);
  await pushRecord(supabase, "users", userId, {
    ...user, pwdSalt: salt, pwdHash: hash, failedAttempts: 0, lockedUntil: 0, lastActiveAt: now,
  }, now);
  await addLog(supabase, "password_reset", adminName, `${String(user.courierCode ?? "")} ${String(user.phone ?? "")}`, now);

  await notifyCourier(supabase, Number(user.tgUserId ?? 0), "ru" as Lang, txt("ru", "new_pass_msg", password));
  return { ok: true, password };
}

// ---------- Registration state machine ----------

interface RegState {
  tgId: number;
  chatId: number;
  username: string;
  step: string;
  lang: Lang;
  phone: string;
  whatsapp: string;
  name: string;
  transport: string;
  transportPhotos: string[];
}

function transportKeyboard(lang: Lang) {
  return {
    inline_keyboard: [[
      { text: txt(lang, "tr_walk"), callback_data: "transport:WALK" },
      { text: txt(lang, "tr_bike"), callback_data: "transport:BIKE" },
    ], [
      { text: txt(lang, "tr_moto"), callback_data: "transport:MOTO" },
      { text: txt(lang, "tr_auto"), callback_data: "transport:AUTO" },
    ]],
  };
}

function skipKeyboard(lang: Lang) {
  return { inline_keyboard: [[{ text: txt(lang, "skip_btn"), callback_data: "passback:skip" }]] };
}

async function loadState(supabase: Supabase, tgId: number): Promise<RegState | null> {
  const data = await readRecord(supabase, "bot_reg", String(tgId));
  return data ? (data as unknown as RegState) : null;
}

async function saveState(supabase: Supabase, state: RegState): Promise<void> {
  await pushRecord(supabase, "bot_reg", String(state.tgId), state as unknown as Data, Date.now());
}

async function submitApplication(supabase: Supabase, s: RegState): Promise<void> {
  const now = Date.now();
  const appId = `app-${s.tgId}`;
  const application: Data = {
    id: appId,
    tgId: s.tgId,
    tgUsername: s.username,
    lang: s.lang,
    phone: `+992${s.phone}`,
    whatsapp: s.whatsapp,
    name: s.name,
    transport: s.transport,
    photos: {
      transport: s.transportPhotos,
      passportFront: `${s.tgId}/passport_front.jpg`,
      passportBack: `${s.tgId}/passport_back.jpg`,
      selfie: `${s.tgId}/selfie.jpg`,
    },
    status: "PENDING",
    createdAt: now,
  };
  await pushRecord(supabase, "courier_applications", appId, application, now);
  await addLog(supabase, "application_submitted", `tg:${s.tgId}`, `${s.name} +992${s.phone}`, now);

  // Reset the dialog state.
  await saveState(supabase, { ...s, step: "SUBMITTED" });

  // Card to the admin chat(s) with approve/reject buttons.
  const trLabel: Record<string, string> = { WALK: "🚶 Пешком", BIKE: "🚲 Велосипед", MOTO: "🏍 Мотоцикл", AUTO: "🚗 Автомобиль" };
  const card =
    `🆕 <b>Новая заявка курьера</b>\n\n` +
    `👤 ${s.name}\n` +
    `📱 +992 ${s.phone.slice(0, 2)} ${s.phone.slice(2, 5)} ${s.phone.slice(5, 7)} ${s.phone.slice(7)}\n` +
    `💬 WhatsApp: ${s.whatsapp}\n` +
    `🚚 ${trLabel[s.transport] ?? s.transport}\n` +
    `🛂 Паспорт: 2 фото, селфи ✅\n` +
    `🔗 tg: @${s.username || "—"} (id ${s.tgId})\n\n` +
    `Одобрить можно и в веб-панели → Заявки.`;
  for (const admin of adminAllowlist()) {
    await tg(await getRegBotToken(supabase), "sendMessage", {
      chat_id: admin,
      text: card,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [[
          { text: "✅ Одобрить", callback_data: `a:${appId}` },
          { text: "❌ Отклонить", callback_data: `r:${appId}` },
        ]],
      },
    });
  }
}

function isImageUpdate(update: Data): { fileId: string; caption: string } | null {
  const msg = (update.message ?? null) as Data | null;
  if (!msg) return null;
  const photos = msg.photo as Data[] | undefined;
  if (photos?.length) {
    const largest = photos[photos.length - 1] as Data;
    return { fileId: String(largest.file_id ?? ""), caption: "" };
  }
  const doc = msg.document as Data | undefined;
  const mime = String(doc?.mime_type ?? "");
  if (doc && mime.startsWith("image/")) return { fileId: String(doc.file_id ?? ""), caption: "" };
  return null;
}

// ---------- Webhook handling ----------

async function handleUpdate(update: Data, supabase: Supabase): Promise<void> {
  const token = await getRegBotToken(supabase);
  const cb = (update.callback_query ?? null) as Data | null;
  // While ADMIN_TELEGRAM_ID is not set yet, record who talks to the bot so the
  // owner's Telegram ID can be pinned (bot_meta is readable only via the API).
  if (adminAllowlist().length === 0) {
    const f = ((cb?.from as Data | undefined) ?? (update.message as Data | undefined)?.from ?? {}) as Data;
    if (f.id) {
      await pushRecord(supabase, "bot_meta", "admin_candidate", {
        tgId: String(f.id),
        name: String(f.first_name ?? ""),
        username: String(f.username ?? ""),
        at: Date.now(),
      }, Date.now());
      console.log(`ADMIN_ID_CANDIDATE ${String(f.id)} ${String(f.first_name ?? "")}`);
    }
  }

  if (cb) {
    const data = String(cb.data ?? "");
    const from = (cb.from ?? {}) as Data;
    const chatId = Number((cb.message as Data | undefined)?.chat ? ((cb.message as Data).chat as Data).id : from.id ?? 0);
    const fromId = String(from.id ?? "");
    const isAdmin = adminAllowlist().includes(fromId);

    if (data.startsWith("a:") || data.startsWith("r:")) {
      if (!isAdmin) {
        await tg(token, "answerCallbackQuery", { callback_query_id: String(cb.id), text: "⛔️ Только для администратора" });
        return;
      }
      const appId = data.slice(2);
      const name = String(from.first_name ?? "") || "Администратор";
      const result = data.startsWith("a:")
        ? await approveApplication(supabase, appId, name)
        : await rejectApplication(supabase, appId, "", name);
      const ok = result.ok === true;
      await tg(token, "answerCallbackQuery", {
        callback_query_id: String(cb.id),
        text: ok
          ? (data.startsWith("a:") ? `Одобрено. Пароль: ${result.password}` : "Отклонено")
          : `Ошибка: ${result.error}`,
        show_alert: true,
      });
      if (ok) {
        const msg = (cb.message ?? {}) as Data;
        await tg(token, "editMessageReplyMarkup", { chat_id: (msg.chat as Data | undefined)?.id, message_id: msg.message_id, reply_markup: { inline_keyboard: [] } }).catch(() => null);
      }
      return;
    }

    // Language / transport / skip callbacks for the registering user.
    const s = (await loadState(supabase, Number(from.id))) ?? newRegState(Number(from.id), chatId, String(from.username ?? ""));
    if (data.startsWith("lang:")) {
      // Legacy keyboards may still send lang: callbacks — always Russian now.
      s.lang = "ru";
      s.step = "PHONE";
      await saveState(supabase, s);
      await tg(token, "sendMessage", {
        chat_id: chatId,
        text: txt("ru", "ask_phone"),
        reply_markup: {
          keyboard: [[{ text: txt("ru", "phone_btn"), request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      });
    } else if (data.startsWith("transport:")) {
      s.transport = data.slice(10);
      const total = TRANSPORT_PHOTO_COUNT[s.transport] ?? 0;
      if (total > 0) {
        s.step = "TPHOTO";
        await saveState(supabase, s);
        await tg(token, "sendMessage", { chat_id: chatId, text: s.transport === "AUTO" ? txt(s.lang, "ask_transport_photo_auto") : txt(s.lang, "ask_transport_photo", 1, total) });
      } else {
        s.step = "PASSPORT_FRONT";
        await saveState(supabase, s);
        await tg(token, "sendMessage", { chat_id: chatId, text: txt(s.lang, "ask_passport_front") });
      }
    } else if (data === "passback:skip") {
      s.step = "SELFIE";
      await saveState(supabase, s);
      await tg(token, "sendMessage", { chat_id: chatId, text: txt(s.lang, "ask_selfie") });
    }
    await tg(token, "answerCallbackQuery", { callback_query_id: String(cb.id) });
    return;
  }

  const msg = (update.message ?? null) as Data | null;
  if (!msg) return;
  const from = (msg.from ?? {}) as Data;
  const tgId = Number(from.id ?? 0);
  const chatId = Number((msg.chat as Data | undefined)?.id ?? tgId);
  const textIn = String(msg.text ?? "").trim();

  const existing = await loadState(supabase, tgId);

  if (textIn === "/start") {
    // Already submitted and waiting? Don't wipe the pending application.
    if (existing?.step === "SUBMITTED") {
      await tg(token, "sendMessage", { chat_id: chatId, text: txt(existing.lang, "pending") });
      return;
    }
    const s = newRegState(tgId, chatId, String(from.username ?? ""));
    s.step = "PHONE";
    await saveState(supabase, s);
    await tg(token, "sendMessage", {
      chat_id: chatId,
      text: txt("ru", "ask_phone"),
      reply_markup: { keyboard: [[{ text: txt("ru", "phone_btn"), request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
    });
    return;
  }
  if (textIn === "/cancel") {
    await tg(token, "sendMessage", { chat_id: chatId, text: "🚫 Регистрация прервана." });
    await saveState(supabase, { ...(existing ?? newRegState(tgId, chatId, "")), step: "CANCELED" } as RegState);
    return;
  }

  let s = existing;
  if (!s || s.step === "SUBMITTED" || s.step === "CANCELED" || s.step === "LANG") {
    // Registration not started yet (or an old language-selection state) → ask for the phone.
    if (!s || s.step !== "PHONE") {
      const fresh = newRegState(tgId, chatId, String(from.username ?? ""));
      fresh.step = "PHONE";
      await saveState(supabase, fresh);
      await tg(token, "sendMessage", {
        chat_id: chatId,
        text: txt("ru", "ask_phone"),
        reply_markup: { keyboard: [[{ text: txt("ru", "phone_btn"), request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
      });
      return;
    }
  }

  const lang = s.lang;
  switch (s.step) {
    case "PHONE": {
      const contact = (msg.contact ?? null) as Data | null;
      if (!contact || Number(contact.user_id ?? 0) !== tgId) {
        await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "ask_phone") });
        return;
      }
      const phone9 = normalizePhone(String(contact.phone ?? ""));
      // Is this phone already a courier?
      const { data: users } = await supabase.from("records").select("data").eq("collection", "users");
      for (const row of (users ?? []) as { data: Data }[]) {
        const d = (row.data ?? {}) as Data;
        if (d.role === "COURIER" && d.deleted !== true && normalizePhone(String(d.phone ?? "")) === phone9) {
          await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "phone_taken") });
          return;
        }
      }
      s.phone = phone9;
      s.step = "WHATSAPP";
      await saveState(supabase, s);
      await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "ask_whatsapp"), reply_markup: { remove_keyboard: true } });
      return;
    }
    case "WHATSAPP": {
      const digits = textIn.replace(/\D/g, "");
      const norm = digits.length === 9 && !digits.startsWith("992") ? `992${digits}` : digits;
      if (norm.length < 9 || norm.length > 14) {
        await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "bad_whatsapp") });
        return;
      }
      const pretty = norm.startsWith("992") ? `+${norm.slice(0, 3)} ${norm.slice(3, 5)} ${norm.slice(5, 8)} ${norm.slice(8, 10)} ${norm.slice(10)}` : `+${norm}`;
      s.whatsapp = pretty;
      s.step = "NAME";
      await saveState(supabase, s);
      await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "ask_name") });
      return;
    }
    case "NAME": {
      const words = textIn.split(/\s+/).filter((w) => w.length >= 2);
      if (words.length < 2) {
        await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "bad_name") });
        return;
      }
      s.name = words.join(" ");
      s.step = "TRANSPORT";
      await saveState(supabase, s);
      await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "ask_transport"), reply_markup: transportKeyboard(lang) });
      return;
    }
    case "TPHOTO": {
      const img = isImageUpdate(update);
      const total = TRANSPORT_PHOTO_COUNT[s.transport] ?? 0;
      if (!img || !img.fileId) {
        await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "bad_photo") });
        return;
      }
      const got = await tgFileBytes(token, img.fileId);
      if (!got || !(await uploadPhoto(supabase, `${tgId}/transport_${s.transportPhotos.length + 1}.jpg`, got.bytes, got.mime))) {
        await tg(token, "sendMessage", { chat_id: chatId, text: "⚠️ Не удалось сохранить фото, попробуйте ещё раз." });
        return;
      }
      s.transportPhotos = [...s.transportPhotos, `${tgId}/transport_${s.transportPhotos.length + 1}.jpg`];
      if (s.transportPhotos.length < total) {
        await saveState(supabase, s);
        await tg(token, "sendMessage", { chat_id: chatId, text: `${txt(lang, "photo_saved", s.transportPhotos.length, total)}\n${txt(lang, "ask_transport_photo", s.transportPhotos.length + 1, total)}` });
      } else {
        s.step = "PASSPORT_FRONT";
        await saveState(supabase, s);
        await tg(token, "sendMessage", { chat_id: chatId, text: `${txt(lang, "photo_saved", total, total)}\n\n${txt(lang, "ask_passport_front")}` });
      }
      return;
    }
    case "PASSPORT_FRONT": {
      const img = isImageUpdate(update);
      if (!img || !img.fileId) {
        await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "bad_photo") });
        return;
      }
      const got = await tgFileBytes(token, img.fileId);
      if (!got || !(await uploadPhoto(supabase, `${tgId}/passport_front.jpg`, got.bytes, got.mime))) {
        await tg(token, "sendMessage", { chat_id: chatId, text: "⚠️ Не удалось сохранить фото, попробуйте ещё раз." });
        return;
      }
      s.step = "PASSPORT_BACK";
      await saveState(supabase, s);
      await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "ask_passport_back"), reply_markup: skipKeyboard(lang) });
      return;
    }
    case "PASSPORT_BACK": {
      const img = isImageUpdate(update);
      if (img?.fileId) {
        const got = await tgFileBytes(token, img.fileId);
        if (!got || !(await uploadPhoto(supabase, `${tgId}/passport_back.jpg`, got.bytes, got.mime))) {
          await tg(token, "sendMessage", { chat_id: chatId, text: "⚠️ Не удалось сохранить фото, попробуйте ещё раз." });
          return;
        }
      }
      s.step = "SELFIE";
      await saveState(supabase, s);
      await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "ask_selfie"), reply_markup: { remove_keyboard: true } });
      return;
    }
    case "SELFIE": {
      const img = isImageUpdate(update);
      if (!img || !img.fileId) {
        await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "bad_photo") });
        return;
      }
      const got = await tgFileBytes(token, img.fileId);
      if (!got || !(await uploadPhoto(supabase, `${tgId}/selfie.jpg`, got.bytes, got.mime))) {
        await tg(token, "sendMessage", { chat_id: chatId, text: "⚠️ Не удалось сохранить фото, попробуйте ещё раз." });
        return;
      }
      await submitApplication(supabase, s);
      await tg(token, "sendMessage", { chat_id: chatId, text: txt(lang, "submitted") });
      return;
    }
    default:
      await tg(token, "sendMessage", {
        chat_id: chatId,
        text: txt("ru", "ask_phone"),
        reply_markup: { keyboard: [[{ text: txt("ru", "phone_btn"), request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
      });
  }
}

function newRegState(tgId: number, chatId: number, username: string): RegState {
  return { tgId, chatId, username, step: "PHONE", lang: "ru", phone: "", whatsapp: "", name: "", transport: "", transportPhotos: [] };
}

// ---------- Entry point ----------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // ---- Internal admin endpoints (web admin panel) ----
  const internalKey = req.headers.get("x-internal-key");
  const expectedInternal = await sha256Hex(`${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!}:nur-internal`);
  if (internalKey === expectedInternal) {
    try {
      const body = await req.json() as Data;
      const adminName = String(body.adminName ?? "Администратор");
      switch (String(body.action ?? "")) {
        case "internal_approve":
          return json(await approveApplication(supabase, String(body.appId ?? ""), adminName));
        case "internal_reject":
          return json(await rejectApplication(supabase, String(body.appId ?? ""), String(body.reason ?? "").trim(), adminName));
        case "internal_new_password":
          return json(await resetPassword(supabase, String(body.userId ?? ""), adminName));
        case "internal_resend_password": {
          // Re-send the CURRENT login info is impossible (hash only) — the panel
          // must use internal_new_password instead.
          return json({ ok: false, error: "unsupported" });
        }
        default:
          return json({ error: "unknown_action" }, 400);
      }
    } catch (e) {
      return json({ error: "server_error", detail: e instanceof Error ? e.message : String(e) }, 500);
    }
  }

  // ---- Telegram webhook ----
  const token = await getRegBotToken(supabase);
  if (!token) return json({ error: "bot_not_configured" }, 503);
  const secretHeader = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (secretHeader !== await sha256Hex(`${token}:nur-webhook`)) {
    return json({ error: "unauthorized" }, 401);
  }

  try {
    const update = await req.json() as Data;
    // Telegram webhooks must be answered fast — heavy work inline is fine for
    // this volume, but guard with a global try/catch so retries don't loop.
    await handleUpdate(update, supabase);
    return json({ ok: true });
  } catch (e) {
    console.error("bot-registration update error:", e instanceof Error ? e.message : e);
    return json({ ok: true });
  }
});
