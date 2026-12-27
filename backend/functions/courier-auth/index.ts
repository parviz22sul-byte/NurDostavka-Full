/**
 * Courier authentication + password recovery for the "Нур Курьер" app.
 *
 * All actions are public (guarded by the project anon key in `apikey`):
 *  - login:          { phone, password } → verifies the PBKDF2 password hash
 *                    stored on the courier's user record. Server-side lockout
 *                    after 5 failed attempts (15 minutes).
 *  - recovery_get:   { phone } → recovery thread messages for this phone.
 *  - recovery_send:  { phone, text } → appends a courier message to the
 *                    recovery thread (collection "messages", threadId
 *                    "recovery-<phone9>") and upserts the recovery ticket
 *                    (collection "recovery") so the web admin sees it.
 *  - consume_secret: { phone } → masks every un-consumed secret (password)
 *                    message in the recovery thread. Called by the app right
 *                    after a successful login so the password does not stay
 *                    visible in the chat.
 *
 * Password hashes (pwdSalt/pwdHash) never leave the server.
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const MAX_ATTEMPTS = 5;
const LOCK_MS = 15 * 60_000;
const PBKDF2_ITERATIONS = 100_000;

type Data = Record<string, unknown>;
type Supabase = ReturnType<typeof createClient>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizePhone(phone: string): string {
  return (phone ?? "").replace(/\D/g, "").slice(-9);
}

function toHex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function hashPassword(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map((h) => parseInt(h, 16)));
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  return toHex(bits);
}

function generatePassword(): string {
  // 6-digit code in 100000–999999 so it always reads as a 6-digit number.
  return String(100000 + Math.floor(Math.random() * 900000));
}

Deno.serve(async (req) => {
  try {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const apiKey = req.headers.get("apikey");
  if (!apiKey || apiKey !== Deno.env.get("SUPABASE_ANON_KEY")) {
    return json({ error: "unauthorized" }, 401);
  }

  let body: Data;
  try {
    body = await req.json() as Data;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const action = String(body.action ?? "");
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  // ---------- helpers ----------
  async function findCourier(phone: string): Promise<{ record_id: string; data: Data } | null> {
    const normalized = normalizePhone(phone);
    if (normalized.length !== 9) return null;
    const { data } = await supabase
      .from("records")
      .select("record_id, data")
      .eq("collection", "users");
    const rows = (data ?? []) as { record_id: string; data: Data }[];
    return rows.find((r) => {
      const d = (r.data ?? {}) as Data;
      return d.role === "COURIER" && d.deleted !== true && normalizePhone(String(d.phone ?? "")) === normalized;
    }) ?? null;
  }

  async function pushRecord(collection: string, recordId: string, record: Data, now: number): Promise<void> {
    // Direct PostgREST call — supabase-js intermittently drops params on rpc.
    const resp = await fetch(`${Deno.env.get("SUPABASE_URL")!}/rest/v1/rpc/sync_push`, {
      method: "POST",
      headers: {
        apikey: Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
        Authorization: `Bearer ${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        p_collection: collection,
        p_record_id: recordId,
        p_client_updated_at: now,
        p_data: record,
      }),
    });
    if (!resp.ok) throw new Error(`sync_push failed: ${resp.status} ${await resp.text()}`);
  }

  // ---------- login ----------
  if (action === "login") {
    const phone = normalizePhone(String(body.phone ?? ""));
    const password = String(body.password ?? "").trim();
    if (phone.length !== 9 || password.length < 4) {
      return json({ ok: false, error: password.length < 4 ? "invalid_password" : "invalid_phone" });
    }

    const found = await findCourier(phone);
    if (!found) return json({ ok: false, error: "account_not_found" });

    const user = found.data;
    const salt = String(user.pwdSalt ?? "");
    const hash = String(user.pwdHash ?? "");
    if (!salt || !hash) {
      // Legacy courier without a password — the admin generates one in the panel.
      return json({ ok: false, error: "no_password" });
    }

    if (typeof user.lockedUntil === "number" && user.lockedUntil > Date.now()) {
      return json({ ok: false, error: "locked", minutes: Math.ceil((user.lockedUntil - Date.now()) / 60_000) });
    }

    const now = Date.now();
    const candidate = await hashPassword(password, salt);
    if (candidate !== hash) {
      const attempts = (typeof user.failedAttempts === "number" ? user.failedAttempts : 0) + 1;
      const lockedUntil = attempts >= MAX_ATTEMPTS ? now + LOCK_MS : 0;
      await pushRecord("users", found.record_id, {
        ...user,
        failedAttempts: lockedUntil ? 0 : attempts,
        lockedUntil,
        lastActiveAt: now,
      }, now);
      return json(lockedUntil
        ? { ok: false, error: "locked", minutes: LOCK_MS / 60_000 }
        : { ok: false, error: "wrong_password" });
    }

    // Success: reset counters, mark online. The DB write keeps pwdSalt/pwdHash
    // (they must survive), only the response is stripped of secret fields.
    const { pwdSalt: _s, pwdHash: _h, ...safeUser } = user;
    const dbUser = { ...user, online: true, lastActiveAt: now, failedAttempts: 0, lockedUntil: 0 };
    await pushRecord("users", found.record_id, dbUser, now);
    return json({ ok: true, user: { ...safeUser, failedAttempts: 0, lockedUntil: 0 }, recordId: found.record_id });
  }

  // ---------- recovery chat (works before login) ----------
  const phone = normalizePhone(String(body.phone ?? ""));
  if (phone.length !== 9) return json({ error: "invalid_phone" }, 400);
  const threadId = `recovery-${phone}`;
  const now = Date.now();

  if (action === "recovery_get") {
    const { data } = await supabase
      .from("records")
      .select("record_id, data")
      .eq("collection", "messages");
    const rows = (data ?? []) as { record_id: string; data: Data }[];
    const messages = rows
      .map((r) => ({ recordId: r.record_id, m: (r.data ?? {}) as Data }))
      .filter(({ m }) => m.threadId === threadId)
      .sort((a, b) => Number(a.m.timestamp ?? 0) - Number(b.m.timestamp ?? 0))
      .map(({ recordId, m }) => ({
        id: String(m.id ?? recordId),
        fromAdmin: m.fromAdmin === true,
        text: String(m.text ?? ""),
        timestamp: Number(m.timestamp ?? 0),
        secret: m.secret === true,
        consumed: m.consumed === true,
      }));
    const ticket = await supabase
      .from("records")
      .select("data")
      .eq("collection", "recovery")
      .eq("record_id", threadId)
      .maybeSingle();
    return json({ ok: true, messages, status: (ticket.data?.data as Data | null)?.status ?? "NEW" });
  }

  if (action === "recovery_send") {
    const text = String(body.text ?? "").trim().slice(0, 1000);
    if (!text) return json({ ok: false, error: "empty_text" });
    const id = crypto.randomUUID();
    await pushRecord("messages", id, {
      id, threadId, fromAdmin: false, text, timestamp: now, readByAdmin: false,
    }, now);
    // Ticket for the admin panel (NEW status re-arms when the courier writes again).
    const existing = await supabase
      .from("records")
      .select("data")
      .eq("collection", "recovery")
      .eq("record_id", threadId)
      .maybeSingle();
    const prev = (existing.data?.data ?? null) as Data | null;
    await pushRecord("recovery", threadId, {
      id: threadId,
      phone: `+992${phone}`,
      status: "NEW",
      createdAt: typeof prev?.createdAt === "number" ? prev.createdAt : now,
      lastMessageAt: now,
    }, now);
    // Admin notification.
    await pushRecord("notifications", id, {
      id, userId: "admin-1", titleKey: "support_new_admin_message", timestamp: now, read: false,
    }, now);
    return json({ ok: true });
  }

  if (action === "consume_secret") {
    const { data } = await supabase
      .from("records")
      .select("record_id, data")
      .eq("collection", "messages");
    const rows = (data ?? []) as { record_id: string; data: Data }[];
    let consumed = 0;
    for (const row of rows) {
      const m = (row.data ?? {}) as Data;
      if (m.threadId !== threadId || m.secret !== true || m.consumed === true) continue;
      await pushRecord("messages", row.record_id, {
        ...m,
        secret: false,
        consumed: true,
        text: "Пароль скрыт (показывался один раз)",
      }, now);
      consumed++;
    }
    return json({ ok: true, consumed });
  }

  return json({ error: "unknown_action" }, 400);
  } catch (e) {
    return json({ error: "server_error", detail: e instanceof Error ? e.message : String(e) }, 500);
  }
});
