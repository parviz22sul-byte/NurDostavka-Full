/**
 * Telegram bot #2 — closed admin archive ("Нур Курьер — Архив").
 *
 * Access: ONLY Telegram IDs from the ADMIN_TELEGRAM_ID env (comma-separated).
 * Everyone else gets complete silence.
 *
 * Features:
 *  - free-text search over couriers (name / phone / WhatsApp / id / courierCode)
 *  - courier card with balance, transport, contacts, status
 *  - document viewer: passport front/back, selfie, transport photos
 *    (downloaded from the private "courier-docs" bucket)
 *  - "🔑 New password" → confirmation → canonical reset via the
 *    bot-registration internal endpoint (hash stored, courier notified by
 *    bot #1, entry written to the access_log)
 */

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-telegram-bot-api-secret-token",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

type Data = Record<string, unknown>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}

async function sha256Hex(s: string): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function tg(token: string, method: string, payload: Data): Promise<Data | null> {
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

async function sendPhotoBytes(token: string, chatId: string | number, bytes: Uint8Array, mime: string, caption: string): Promise<void> {
  const form = new FormData();
  form.append("chat_id", String(chatId));
  if (caption) form.append("caption", caption);
  form.append("photo", new Blob([bytes as unknown as BlobPart], { type: mime }), "photo.jpg");
  try {
    await fetch(`https://api.telegram.org/bot${token}/sendPhoto`, { method: "POST", body: form });
  } catch { /* best effort */ }
}

const TR_LABEL: Record<string, string> = { WALK: "🚶 Пешком", BIKE: "🚲 Велосипед", MOTO: "🏍 Мотоцикл", AUTO: "🚗 Автомобиль" };

function fmtMoney(n: number): string {
  return `${Math.round(n * 100) / 100} смн`;
}

function fmtDate(ts: number): string {
  if (!ts) return "—";
  const d = new Date(ts);
  return d.toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Dushanbe" });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

/** Admin allowlist: ADMIN_TELEGRAM_ID env first, bot_secrets table as fallback. */
async function adminAllowlist(supabase: SupabaseClient): Promise<string[]> {
  const env = (Deno.env.get("ADMIN_TELEGRAM_ID") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  if (env.length > 0) return env;
  try {
    const { data } = await supabase
      .from("bot_secrets")
      .select("value")
      .eq("key", "ADMIN_TELEGRAM_ID")
      .maybeSingle();
    return String((data as Record<string, unknown> | null)?.value ?? "")
      .split(",").map((x) => x.trim()).filter(Boolean);
  } catch {
    return [];
  }
}
  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const token = Deno.env.get("ARCHIVE_BOT_TOKEN") ?? "";
  if (!token) return json({ error: "bot_not_configured" }, 503);
  const secretHeader = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (secretHeader !== await sha256Hex(`${token}:nur-webhook`)) {
    return json({ error: "unauthorized" }, 401);
  }

  const allow = await adminAllowlist(supabase);
  if (allow.length === 0) return json({ error: "admin_not_configured" }, 503);

  let update: Data;
  try {
    update = await req.json() as Data;
  } catch {
    return json({ ok: true });
  }

  const cb = (update.callback_query ?? null) as Data | null;
  const msg = (update.message ?? null) as Data | null;
  const from = (cb ? cb.from : msg?.from) as Data | undefined;
  const fromId = String(from?.id ?? "");

  // Silence for everyone who is not the admin.
  if (!allow.includes(fromId)) return json({ ok: true });

  const chatId = cb
    ? Number(((cb.message as Data | undefined)?.chat as Data | undefined)?.id ?? fromId)
    : Number((msg?.chat as Data | undefined)?.id ?? fromId);

  // ---------- callbacks ----------
  if (cb) {
    const data = String(cb.data ?? "");
    if (data === "cancel") {
      await tg(token, "editMessageReplyMarkup", {
        chat_id: chatId, message_id: ((cb.message as Data).message_id), reply_markup: { inline_keyboard: [] },
      });
      await tg(token, "answerCallbackQuery", { callback_query_id: String(cb.id) });
      return json({ ok: true });
    }
    if (data.startsWith("docs:")) {
      const userId = data.slice(5);
      const { data: row } = await supabase.from("records").select("data").eq("collection", "users").eq("record_id", userId).maybeSingle();
      const u = (row?.data ?? null) as Data | null;
      await tg(token, "answerCallbackQuery", { callback_query_id: String(cb.id) });
      if (!u) {
        await tg(token, "sendMessage", { chat_id: chatId, text: "⚠️ Курьер не найден." });
        return json({ ok: true });
      }
      const docs: [string, string][] = [
        ["🛂 Паспорт (стр. 1):", String(u.docPassportFront ?? "")],
        ["🛂 Паспорт (прописка):", String(u.docPassportBack ?? "")],
        ["🤳 Селфи с паспортом:", String(u.docSelfie ?? "")],
      ];
      let sent = 0;
      for (const [caption, path] of docs) {
        if (!path) continue;
        const dl = await supabase.storage.from("courier-docs").download(path);
        if (dl.error || !dl.data) continue;
        const bytes = new Uint8Array(await dl.data.arrayBuffer());
        await sendPhotoBytes(token, chatId, bytes, "image/jpeg", caption);
        sent++;
      }
      const transport = Array.isArray(u.docTransport) ? (u.docTransport as string[]) : [];
      let i = 0;
      for (const path of transport) {
        if (!path) continue;
        const dl = await supabase.storage.from("courier-docs").download(path);
        if (dl.error || !dl.data) continue;
        const bytes = new Uint8Array(await dl.data.arrayBuffer());
        await sendPhotoBytes(token, chatId, bytes, "image/jpeg", `🚚 Транспорт ${++i}:`);
        sent++;
      }
      if (sent === 0) await tg(token, "sendMessage", { chat_id: chatId, text: "📂 Документы не найдены (заявка без фото или файлы утеряны)." });
      return json({ ok: true });
    }
    if (data.startsWith("pwd:")) {
      const userId = data.slice(4);
      await tg(token, "sendMessage", {
        chat_id: chatId,
        text: `⚠️ Сгенерировать НОВЫЙ пароль для курьера?\nСтарый пароль сразу перестанет действовать, курьеру придёт новый в бота регистрации.`,
        reply_markup: {
          inline_keyboard: [[
            { text: "✅ Да, сгенерировать", callback_data: `pwdyes:${userId}` },
            { text: "❌ Отмена", callback_data: "cancel" },
          ]],
        },
      });
      await tg(token, "answerCallbackQuery", { callback_query_id: String(cb.id) });
      return json({ ok: true });
    }
    if (data.startsWith("pwdyes:")) {
      const userId = data.slice(7);
      const internalKey = await sha256Hex(`${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!}:nur-internal`);
      const resp = await fetch(`${Deno.env.get("SUPABASE_URL")!}/functions/v1/bot-registration`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-internal-key": internalKey },
        body: JSON.stringify({ action: "internal_new_password", userId, adminName: "Архив-бот" }),
      });
      const result = await resp.json() as { ok?: boolean; password?: string; error?: string };
      await tg(token, "answerCallbackQuery", { callback_query_id: String(cb.id) });
      if (result.ok && result.password) {
        const { data: row } = await supabase.from("records").select("data").eq("collection", "users").eq("record_id", userId).maybeSingle();
        const u = (row?.data ?? {}) as Data;
        await tg(token, "sendMessage", {
          chat_id: chatId,
          text: `🔑 Новый пароль для ${String(u.name ?? userId)}\n📱 ${String(u.phone ?? "")}\n\n🔑 ${result.password}\n\nПароль показан один раз — сохраните. Курьеру отправлен тот же пароль в бота регистрации.`,
        });
      } else {
        await tg(token, "sendMessage", { chat_id: chatId, text: `⚠️ Не удалось: ${result.error ?? "ошибка"}` });
      }
      return json({ ok: true });
    }
    await tg(token, "answerCallbackQuery", { callback_query_id: String(cb.id) });
    return json({ ok: true });
  }

  // ---------- text commands / search ----------
  const text = String(msg?.text ?? "").trim();
  if (!text) return json({ ok: true });

  if (text === "/start" || text === "/help") {
    await tg(token, "sendMessage", {
      chat_id: chatId,
      text: "🔐 <b>Архив курьеров — закрытый доступ</b>\n\nОтправьте для поиска: имя / фамилию / телефон / WhatsApp / ID / код курьера.\n\nПримеры: <i>Каримов</i>, <i>900123456</i>, <i>К-0001</i>",
      parse_mode: "HTML",
    });
    return json({ ok: true });
  }

  if (text === "/log" || text === "журнал") {
    const { data: rows } = await supabase.from("records").select("data").eq("collection", "access_log");
    const entries = ((rows ?? []) as { data: Data }[])
      .map((r) => r.data)
      .sort((a, b) => Number(b.timestamp ?? 0) - Number(a.timestamp ?? 0))
      .slice(0, 15);
    if (entries.length === 0) {
      await tg(token, "sendMessage", { chat_id: chatId, text: "Журнал пуст." });
      return json({ ok: true });
    }
    const lines = entries.map((e) => `${fmtDate(Number(e.timestamp ?? 0))} — ${String(e.action ?? "")}: ${String(e.details ?? "")} (${String(e.by ?? "")})`);
    await tg(token, "sendMessage", { chat_id: chatId, text: `🗒 Последние события:\n\n${lines.join("\n")}` });
    return json({ ok: true });
  }

  // ---------- courier search ----------
  const q = text.toLowerCase().replace(/\s+/g, " ");
  const qDigits = q.replace(/\D/g, "").slice(-9);
  const { data: rows } = await supabase.from("records").select("record_id, data").eq("collection", "users");
  const matches = ((rows ?? []) as { record_id: string; data: Data }[])
    .filter((r) => {
      const d = (r.data ?? {}) as Data;
      if (d.role !== "COURIER" || d.deleted === true) return false;
      const name = String(d.name ?? "").toLowerCase();
      const phone = String(d.phone ?? "").replace(/\D/g, "").slice(-9);
      const wa = String(d.whatsapp ?? "").replace(/\D/g, "");
      const code = String(d.courierCode ?? "").toLowerCase();
      return (
        name.includes(q) ||
        (qDigits.length >= 4 && (phone.includes(qDigits) || wa.includes(qDigits))) ||
        (q.length >= 3 && code.includes(q)) ||
        r.record_id.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => String(a.data?.courierCode ?? "").localeCompare(String(b.data?.courierCode ?? ""), "ru"))
    .slice(0, 5);

  if (matches.length === 0) {
    await tg(token, "sendMessage", { chat_id: chatId, text: `🔍 По запросу «${text}» ничего не найдено.` });
    return json({ ok: true });
  }

  for (const m of matches) {
    const d = (m.data ?? {}) as Data;
    const phone9 = String(d.phone ?? "").replace(/\D/g, "").slice(-9);
    const verification = d.verification === "APPROVED" ? "✅ Верифицирован" : d.verification === "REJECTED" ? "❌ Отклонён" : "⏳ Не верифицирован";
    const online = d.online === true ? "🟢 онлайн" : `⚫️ был: ${fmtDate(Number(d.lastActiveAt ?? 0))}`;
    const card =
      `👤 <b>${String(d.name ?? "—")}</b>  ${String(d.courierCode ?? "")}\n` +
      `🆔 ${m.record_id}\n` +
      `📱 +992 ${phone9.slice(0, 2)} ${phone9.slice(2, 5)} ${phone9.slice(5, 7)} ${phone9.slice(7)}\n` +
      `💬 WhatsApp: ${String(d.whatsapp ?? "—")}\n` +
      (d.tgUsername ? `🔗 @${String(d.tgUsername).replace(/^@/, "")}\n` : "") +
      `🚚 ${TR_LABEL[String(d.transportType ?? "WALK")] ?? "—"}\n` +
      `${verification}\n` +
      `💰 Баланс: ${fmtMoney(Number(d.balance ?? 0))} · Долг: ${fmtMoney(Number(d.debt ?? 0))}\n` +
      `${online}\n` +
      (d.isBlocked === true ? `⛔️ ЗАБЛОКИРОВАН: ${String(d.blockReason ?? "—")}\n` : "") +
      (d.tgUserId ? `tg id: ${String(d.tgUserId)}\n` : "");
    await tg(token, "sendMessage", {
      chat_id: chatId,
      text: card,
      parse_mode: "HTML",
      reply_markup: {
        inline_keyboard: [
          [{ text: "🛂 Документы", callback_data: `docs:${m.record_id}` }],
          [{ text: "🔑 Сгенерировать новый пароль", callback_data: `pwd:${m.record_id}` }],
        ],
      },
    });
  }
  return json({ ok: true });
});
