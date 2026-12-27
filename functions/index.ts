export { VerificationDO } from "./verification-do";
import { privacyResponse } from "./privacy";
import { deleteAccountPageResponse, handleDeleteAccountRequest } from "./delete-account";

type Env = {
  DO: Fetcher;
  TELEGRAM_BOT_TOKEN: string;
  // SMS-шлюз для входа отправителей (необязательно). Задаётся, когда владелец
  // зарегистрируется в SMS-сервисе. Пока пусто — код уходит через Telegram.
  SMS_PROVIDER?: string; // "twilio" | "d7" | "payom" | "none"
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM?: string; // номер-отправитель или alphanumeric sender ID
  TWILIO_MESSAGING_SERVICE_SID?: string;
  // D7 Networks (d7networks.com) — альтернатива Twilio, alphanumeric sender ID
  D7_API_TOKEN?: string; // Bearer-токен из app.d7networks.com/api-tokens
  D7_SENDER?: string; // alphanumeric sender ID, например "NurDostavka" (3-11 симв.)
  // Payom.tj (SMS-сервис Таджикистана): Bearer-токен и хост из личного кабинета.
  PAYOM_API_TOKEN?: string;
  PAYOM_HOST?: string; // например "lk.payom.tj" — хост из личного кабинета/документации
  PAYOM_SENDER?: string; // имя отправителя, например "NurDostavka"
};

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

function corsResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

// ---------- Sync proxy (запасной путь синхронизации) ----------
// Приложение обычно ходит в Supabase напрямую. Если прямой маршрут до
// supabase.co недоступен на сети пользователя (DNS/IPv6/оператор), тот же
// вызов повторяется через этот Worker — канал, по которому уже ходят коды
// верификации и который заведомо работает у всех клиентов.
const SUPABASE_URL = "https://mrdvfhicgecaobahxvul.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_h26iYaVvi_dFfMapZxfVuw_f4qUdc0o";

async function proxyToSupabase(functionPath: string, request: Request): Promise<Response> {
  const body = await request.text();
  const resp = await fetch(`${SUPABASE_URL}${functionPath}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
    },
    body,
  });
  const text = await resp.text();
  return new Response(text, {
    status: resp.status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });
}

// Постоянная кнопка «Поделиться номером»: всегда видна внизу чата, при нажатии
// Telegram сам отправляет номер, привязанный к аккаунту (ничего вводить не нужно).
const SHARE_PHONE_KB = {
  keyboard: [[{ text: "\u{1F4F1} Рақами телефонро фиристед", request_contact: true }]],
  resize_keyboard: true,
  is_persistent: true,
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS });
    }

    const url = new URL(request.url);
    const path = url.pathname;

    // ---------- Privacy policy (public page) ----------
    if (path === "/privacy" && request.method === "GET") {
      return privacyResponse();
    }

    // ---------- Account deletion (public page, Google Play requirement) ----------
    if (path === "/delete-account" && request.method === "GET") {
      return deleteAccountPageResponse();
    }

    if (path === "/api/delete-account-request" && request.method === "POST") {
      return handleDeleteAccountRequest(request, env);
    }

    // ---------- Health check ----------
    if (path === "/ping") {
      return corsResponse({ ok: true, time: Date.now() });
    }

    // ---------- API: Request code ----------
    if (path === "/api/request-code" && request.method === "POST") {
      const { phone, via } = await request.json() as { phone: string; via?: string };
      if (!phone || phone.trim().length < 4) {
        return corsResponse({ success: false, error: "invalid_phone" }, 400);
      }

      await dispatchToDO(env, "/store-pending", { phone });
      const botUsername = await getBotUsername(env);

      // SMS-доставка кода (только для входа отправителей — приложение шлёт
      // via:"sms"). Если SMS-шлюз не настроен или не сработал — тихий откат
      // на доставку через Telegram, вход никогда не ломается.
      if (via === "sms" && env.SMS_PROVIDER === "twilio") {
        const code = await generateAndStoreCode(env, phone);
        if (code && (await sendSmsViaTwilio(env, normalizePhone(phone), code))) {
          return corsResponse({ success: true, sent: "sms", botUrl: null });
        }
      }
      if (via === "sms" && env.SMS_PROVIDER === "d7") {
        const code = await generateAndStoreCode(env, phone);
        if (code && (await sendSmsViaD7(env, normalizePhone(phone), code))) {
          return corsResponse({ success: true, sent: "sms", botUrl: null });
        }
      }
      if (via === "sms" && env.SMS_PROVIDER === "payom") {
        const code = await generateAndStoreCode(env, phone);
        if (code && (await sendSmsViaPayom(env, normalizePhone(phone), code))) {
          return corsResponse({ success: true, sent: "sms", botUrl: null });
        }
      }

      // Если бот уже знает чат этого номера (привязывали раньше) — код
      // отправляется в Telegram автоматически, открывать бота не нужно.
      const chatResp = await dispatchToDO(env, "/get-chat", { phone });
      const chat = await chatResp.json() as { chatId?: number | null };
      if (chat.chatId != null) {
        const code = await generateAndStoreCode(env, phone);
        if (code) {
          await sendTelegramMessage(env, chat.chatId,
            `\u2705 Коди тасдиқи шумо: ${code}\n\n` +
            "Ин кодро дар барномаи NUR DOSTAVKA ворид кунед.",
          );
          return corsResponse({ success: true, sent: "telegram", botUrl: null });
        }
      }

      // Первая привязка: одна кнопка «Запустить» в боте (номер зашит в ссылку)
      // — и код приходит автоматически, ничего вводить не нужно.
      return corsResponse({
        success: true,
        sent: "need_link",
        botUrl: `https://t.me/${botUsername}?start=${normalizePhone(phone)}`,
      });
    }

    // ---------- API: Check status ----------
    if (path === "/api/check-status" && request.method === "POST") {
      const { phone } = await request.json() as { phone: string };
      const doResp = await dispatchToDO(env, "/check-status", { phone });
      const result = await doResp.json();
      return corsResponse(result);
    }

    // ---------- API: Verify code ----------
    if (path === "/api/verify-code" && request.method === "POST") {
      const { phone, code } = await request.json() as { phone: string; code: string };
      const doResp = await dispatchToDO(env, "/verify-code", { phone, code });
      const result = await doResp.json();
      return corsResponse(result);
    }

    // ---------- API: Cloud sync proxy (запасной путь) ----------
    if (path === "/api/sync" && request.method === "POST") {
      return proxyToSupabase("/functions/v1/sync", request);
    }

    // ---------- API: Photo upload proxy (запасной путь) ----------
    if (path === "/api/photo" && request.method === "POST") {
      return proxyToSupabase("/functions/v1/photo-api", request);
    }

    if (path === "/api/delete-account" && request.method === "POST") {
      return proxyToSupabase("/functions/v1/delete-account", request);
    }

    // ---------- Telegram webhook ----------
    if (path === "/telegram/webhook" && request.method === "POST") {
      return handleTelegramUpdate(request, env);
    }

    // ---------- Telegram setup ----------
    if (path === "/telegram/setup" && request.method === "GET") {
      const webhookUrl = `https://${url.host}/telegram/webhook`;
      const resp = await fetch(
        `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/setWebhook`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: webhookUrl }),
        },
      );
      const result = await resp.json();

      // Команда в меню бота (синяя кнопка слева от поля ввода).
      const commandsResp = await fetch(
        `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/setMyCommands`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            commands: [
              { command: "start", description: "\u{1F4F1} Рақамро фиристед ва код гиред" },
            ],
          }),
        },
      );
      const commands = await commandsResp.json();
      return corsResponse({ webhook: result, commands });
    }

    return corsResponse({ error: "not found" }, 404);
  },
} satisfies ExportedHandler<Env>;

// ---------- Helpers ----------

async function dispatchToDO(env: Env, path: string, body: Record<string, string>): Promise<Response> {
  const req = new Request(`https://internal${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Rork-DO-Class": "VerificationDO",
      "X-Rork-DO-Id": "verification-store",
    },
    body: JSON.stringify(body),
  });
  return env.DO.fetch(req);
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "").slice(-9);
}

async function generateAndStoreCode(env: Env, phone: string): Promise<string | null> {
  let code: string;
  do {
    code = Math.floor(1000 + Math.random() * 9000).toString();
  } while (code === "0009");
  const resp = await dispatchToDO(env, "/set-code", { phone, code, telegramPhone: phone });
  return resp.ok ? code : null;
}

interface TelegramUpdate {
  message?: {
    message_id: number;
    from?: { id: number };
    chat: { id: number };
    text?: string;
    contact?: {
      phone_number: string;
      user_id?: number;
    };
  };
  callback_query?: {
    from: { id: number };
    data: string;
    message?: { chat: { id: number } };
  };
}

async function handleTelegramUpdate(request: Request, env: Env): Promise<Response> {
  const update = await request.json() as TelegramUpdate;
  const chatId = update.message?.chat.id ?? update.callback_query?.message?.chat.id;
  const fromId = update.message?.from?.id ?? update.callback_query?.from.id;

  // Handle /start command
  if (update.message?.text?.startsWith("/start")) {
    if (chatId == null) return new Response("ok");
    // Deep link из приложения: t.me/bot?start=<номер> — достаточно одного
    // нажатия «Запустить», код придёт сам.
    const startDigits = update.message.text.slice("/start".length).replace(/\D/g, "");
    if (startDigits.length >= 4) {
      await processPhoneVerification(env, chatId, startDigits);
      return new Response("ok");
    }
    await sendTelegramMessage(env, chatId,
      "Ба NUR DOSTAVKA хуш омадед! \u{1F6F4}\n\n" +
      "Тугмаи «Рақами телефонро фиристед»-ро пахш кунед — коди тасдиқ худкор ин ҷо меояд.",
      SHARE_PHONE_KB,
    );
    return new Response("ok");
  }

  // Handle contact sharing
  if (update.message?.contact && chatId != null && fromId != null) {
    const contact = update.message.contact;

    // Verify the user shared their own contact, not someone else's.
    if (contact.user_id == null || contact.user_id !== fromId) {
      await sendTelegramMessage(env, chatId,
        "\u274C Рақами телефон ба ҳисоби Telegram-и шумо мувофиқ нест.\n\n" +
        "Лутфан ҳамон рақами телефонро фиристед, ки ба ин ҳисоби Telegram пайваст аст. " +
        "Мо рақами дигаронро қабул намекунем — ин барои пешгирии ҳисобҳои қалбакӣ зарур аст.",
        SHARE_PHONE_KB,
      );
      return new Response("ok");
    }

    await processPhoneVerification(env, chatId, contact.phone_number);
    return new Response("ok");
  }

  // Ручной ввод номера тоже работает (обратная совместимость).
  const typedText = update.message?.text;
  if (chatId != null && typedText && /^\d{4,}$/.test(typedText.replace(/\D/g, ""))) {
    await processPhoneVerification(env, chatId, typedText);
    return new Response("ok");
  }

  // Handle any other text: ask to share contact
  if (chatId != null) {
    await sendTelegramMessage(env, chatId,
      "Лутфан тугмаи «Рақами телефонро фиристед»-ро дар поён пахш кунед — код худкор меояд. " +
      "Мо танҳо рақами пайвасти ҳисоби Telegram-и шуморо қабул мекунем.",
      SHARE_PHONE_KB,
    );
  }

  return new Response("ok");
}

async function processPhoneVerification(env: Env, chatId: number, phone: string): Promise<void> {
  // Find a pending verification matching this phone
  const findResp = await dispatchToDO(env, "/find-by-phone", { phone });
  const findResult = await findResp.json() as { found: boolean; phone?: string };

  if (findResult.found && findResult.phone) {
    // Phone matches! Generate 4-digit code. Never use the reserved master code.
    let code: string;
    do {
      code = Math.floor(1000 + Math.random() * 9000).toString();
    } while (code === "0009");

    await dispatchToDO(env, "/set-code", {
      phone: findResult.phone,
      code,
      telegramPhone: phone,
    });
    // Запоминаем чат — следующие коды будут приходить автоматически.
    await dispatchToDO(env, "/save-chat", { phone, chatId: String(chatId) });

    await sendTelegramMessage(env, chatId,
      `\u2705 Коди тасдиқи шумо: ${code}\n\n` +
      "Ин кодро дар барномаи NUR DOSTAVKA ворид кунед.",
      SHARE_PHONE_KB,
    );
  } else {
    await sendTelegramMessage(env, chatId,
      "\u274C Рақами телефон мувофиқ нест.\n\n" +
      "Боварӣ ҳосил кунед, ки дар барнома ҳамон рақами телефонро ворид кардаед, " +
      "ки ба ин ҳисоби Telegram пайваст аст.\n\n" +
      "Ба барнома баргардед, рақами дурустро ворид кунед ва дубора код талаб кунед.",
      SHARE_PHONE_KB,
    );
  }
}

// ---------- SMS-шлюз (D7 Networks) ----------
// Альтернатива Twilio после отказа в верификации: alphanumeric sender ID
// "NurDostavka" без покупки номера. Латиница + цифры (data_coding: text),
// чтобы SMS не билась на 2 части и тарифицировалась как 1 сообщение.
async function sendSmsViaD7(env: Env, phone: string, code: string): Promise<boolean> {
  const token = env.D7_API_TOKEN;
  const sender = env.D7_SENDER || "NurDostavka";
  if (!token) return false;
  try {
    const resp = await fetch("https://api.d7networks.com/messages/v1/send", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        messages: [
          {
            channel: "sms",
            originator: sender,
            recipients: [phone],
            content: `NUR DOSTAVKA: kod podtverzhdeniya ${code}`,
            msg_type: "text",
            data_coding: "text",
          },
        ],
      }),
    });
    if (!resp.ok) {
      console.error("d7 sms failed", resp.status, await resp.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("d7 sms error", err);
    return false;
  }
}

// ---------- SMS-шлюз (Payom.tj) ----------
// SMS-сервис Таджикистана: REST API из личного кабинета. Токен и хост выдаёт
// Payom после регистрации. Возвращает true, если SMS принята шлюзом.
async function sendSmsViaPayom(env: Env, phone: string, code: string): Promise<boolean> {
  const token = env.PAYOM_API_TOKEN;
  const host = env.PAYOM_HOST;
  if (!token || !host) return false;
  try {
    const resp = await fetch(`https://${host}/api/message`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        telephone: phone,
        text: `NUR DOSTAVKA: kod podtverzhdeniya ${code}`,
        senderName: env.PAYOM_SENDER || "NurDostavka",
        type: "SMS",
      }),
    });
    if (!resp.ok) {
      console.error("payom sms failed", resp.status, await resp.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("payom sms error", err);
    return false;
  }
}

// ---------- SMS-шлюз (Twilio) ----------
// Вход отправителей: код подтверждения приходит обычной SMS на номер.
// Возвращает true, если SMS принята шлюзом.
async function sendSmsViaTwilio(env: Env, phone: string, code: string): Promise<boolean> {
  const sid = env.TWILIO_ACCOUNT_SID;
  const token = env.TWILIO_AUTH_TOKEN;
  if (!sid || !token || (!env.TWILIO_FROM && !env.TWILIO_MESSAGING_SERVICE_SID)) return false;
  const params = new URLSearchParams({
    To: phone,
    Body: `NUR DOSTAVKA: код подтверждения ${code}`,
  });
  if (env.TWILIO_MESSAGING_SERVICE_SID) {
    params.set("MessagingServiceSid", env.TWILIO_MESSAGING_SERVICE_SID);
  } else {
    params.set("From", env.TWILIO_FROM as string);
  }
  try {
    const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: "Basic " + btoa(`${sid}:${token}`),
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
      },
      body: params.toString(),
    });
    if (!resp.ok) {
      console.error("twilio sms failed", resp.status, await resp.text());
      return false;
    }
    return true;
  } catch (err) {
    console.error("twilio sms error", err);
    return false;
  }
}

async function sendTelegramMessage(env: Env, chatId: number, text: string, replyMarkup?: unknown): Promise<void> {
  const body: Record<string, unknown> = { chat_id: chatId, text };
  if (replyMarkup) body.reply_markup = replyMarkup;
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (e) {
    console.error("Failed to send Telegram message:", e);
  }
}

async function getBotUsername(env: Env): Promise<string> {
  try {
    const resp = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/getMe`);
    const data = await resp.json() as { ok: boolean; result?: { username: string } };
    if (data.ok && data.result?.username) return data.result.username;
  } catch (e) {
    console.error("Failed to get bot username:", e);
  }
  return "NurDostavkaBot";
}
