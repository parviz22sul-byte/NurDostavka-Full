/**
 * Admin API edge function for the Nur Dostavka web admin panel.
 *
 * One entry point for everything the web admin needs:
 *  - request_code: sends a login code to the admin's Telegram (via the Worker,
 *    which owns the bot + Durable Object code store)
 *  - verify: checks the Telegram code AND the master code AND that the phone
 *    belongs to the ADMIN user record, then issues a signed session token
 *  - pull: incremental record pull (same version cursor protocol as the app sync)
 *  - op: admin business operations (orders, couriers, top-ups, support, settings)
 *
 * Session tokens are HMAC-SHA256 signed with a key derived from the service
 * role key — no session rows, no extra state, 30-day expiry, verified offline.
 *
 * All writes go through the `sync_push` RPC so the version counter advances
 * and every connected device (sender app, courier app) pulls admin changes
 * on its next sync — the same last-write-wins protocol as the mobile app.
 *
 * Auth: callers must send the project anon key in the `apikey` header plus a
 * valid session token in `token` for pull/op. Actions request_code and verify
 * are public (rate-limited by the Worker's code flow).
 */

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

const WORKER_URL = "https://nur-dostavka-backend.rork.app";
const MASTER_CODE = "0009";
const SESSION_TTL_MS = 30 * 24 * 60 * 60_000; // 30 days
const PAGE_SIZE = 1000;
const REVIEWER = "Администратор";

interface PullRow {
  collection: string;
  record_id: string;
  client_updated_at: number;
  data: unknown;
  version: number;
}

type Data = Record<string, unknown>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function normalizePhone(phone: string): string {
  return (phone ?? "").replace(/\D/g, "").slice(-9);
}

async function sha256Hex(s: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** Password hashes never reach any client — strip them from user records. */
function stripSecrets(data: unknown): unknown {
  if (data && typeof data === "object") {
    const copy = { ...(data as Data) };
    delete copy.pwdSalt;
    delete copy.pwdHash;
    return copy;
  }
  return data;
}

// ---------- Session tokens (HMAC, no server-side state) ----------

function b64url(bytes: Uint8Array | string): string {
  const bin = typeof bytes === "string" ? bytes : String.fromCharCode(...bytes);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): string {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return atob(s);
}

async function hmacKey(): Promise<CryptoKey> {
  const material = `${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!}#nur-admin-session-v1`;
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(material));
  return crypto.subtle.importKey("raw", digest, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}

async function sign(payload: string): Promise<string> {
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(), new TextEncoder().encode(payload));
  return b64url(new Uint8Array(sig));
}

async function issueToken(phone: string): Promise<string> {
  const payload = b64url(JSON.stringify({ phone: normalizePhone(phone), exp: Date.now() + SESSION_TTL_MS }));
  return `${payload}.${await sign(payload)}`;
}

async function readToken(token: string): Promise<{ phone: string } | null> {
  const dot = token.indexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const expected = await sign(payload);
  if (expected !== token.slice(dot + 1)) return null;
  try {
    const data = JSON.parse(fromB64url(payload)) as { phone?: string; exp?: number };
    if (!data.phone || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return { phone: data.phone };
  } catch {
    return null;
  }
}

// ---------- Record helpers ----------

type Supabase = ReturnType<typeof createClient>;

async function readRecord(supabase: Supabase, collection: string, recordId: string): Promise<Data | null> {
  const { data } = await supabase
    .from("records")
    .select("data")
    .eq("collection", collection)
    .eq("record_id", recordId)
    .maybeSingle();
  return (data?.data ?? null) as Data | null;
}

/** Writes a record through sync_push so the version advances and all devices pull it. */
async function writeRecord(
  supabase: Supabase,
  collection: string,
  recordId: string,
  record: Data,
  clientUpdatedAt: number,
): Promise<void> {
  const { error } = await supabase.rpc("sync_push", {
    p_collection: collection,
    p_record_id: recordId,
    p_client_updated_at: clientUpdatedAt,
    p_data: record,
  });
  if (error) throw new Error(`sync_push failed: ${error.message}`);
}

/** Same sync the delete-account web form uses — the web admin writes on behalf of the ADMIN role. */
async function addNotification(supabase: Supabase, userId: string, titleKey: string, now: number): Promise<void> {
  const id = crypto.randomUUID();
  await writeRecord(supabase, "notifications", id, {
    id, userId, titleKey, timestamp: now, read: false,
  }, now);
}

async function addHistory(
  supabase: Supabase,
  orderId: string,
  actionKey: string,
  details: string,
  now: number,
): Promise<void> {
  const id = crypto.randomUUID();
  await writeRecord(supabase, "order_history", id, {
    id, orderId, timestamp: now, actionKey,
    details, actorName: REVIEWER, actorRole: "ADMIN",
  }, now);
}

/** Canonical courier-account logic lives in the bot-registration function;
 *  the panel calls its internal endpoints with a derived key. */
async function callBotInternal(body: Data): Promise<Data> {
  const key = await sha256Hex(`${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!}:nur-internal`);
  const resp = await fetch(`${Deno.env.get("SUPABASE_URL")!}/functions/v1/bot-registration`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-internal-key": key },
    body: JSON.stringify(body),
  });
  return (await resp.json()) as Data;
}

async function findAdmin(supabase: Supabase, phone: string): Promise<Data | null> {
  const normalized = normalizePhone(phone);
  if (normalized.length < 4) return null;
  const { data } = await supabase
    .from("records")
    .select("record_id, data")
    .eq("collection", "users");
  const rows = (data ?? []) as { record_id: string; data: Data }[];
  return rows.find((r) => {
    const d = (r.data ?? {}) as Data;
    return d.role === "ADMIN" && d.deleted !== true && normalizePhone(String(d.phone ?? "")) === normalized;
  })?.data ?? null;
}

// ---------- Admin operations ----------

interface OpResult {
  ok: boolean;
  error?: string;
  detail?: string;
}

async function runOp(supabase: Supabase, op: string, p: Data, adminName: string): Promise<OpResult> {
  const now = Date.now();

  const readOrder = async (orderId: string) => readRecord(supabase, "orders", orderId);
  const readUser = async (userId: string) => readRecord(supabase, "users", userId);

  switch (op) {
    // ---------- Orders ----------
    case "cancel_order": {
      const order = await readOrder(String(p.orderId));
      if (!order) return { ok: false, error: "order_not_found" };
      const reasonText = String(p.reasonText ?? "").trim();
      await writeRecord(supabase, "orders", String(p.orderId), {
        ...order,
        status: "CANCELLED",
        cancelReason: "OTHER",
        cancelReasonText: reasonText,
        updatedAt: now,
      }, now);
      if (typeof order.senderId === "string" && order.senderId) {
        await addNotification(supabase, order.senderId, "notif_order_cancelled", now);
      }
      if (typeof order.courierId === "string" && order.courierId) {
        await addNotification(supabase, order.courierId, "notif_order_cancelled", now);
      }
      await addHistory(supabase, String(p.orderId), "history_admin_cancelled", reasonText, now);
      return { ok: true };
    }

    case "assign_courier": {
      const courier = await readUser(String(p.courierId));
      if (!courier) return { ok: false, error: "courier_not_found" };
      const order = await readOrder(String(p.orderId));
      if (!order) return { ok: false, error: "order_not_found" };
      const startLat = 38.5357 + (Math.random() - 0.5) * 0.02;
      const startLng = 68.7791 + (Math.random() - 0.5) * 0.02;
      await writeRecord(supabase, "orders", String(p.orderId), {
        ...order,
        status: "FOUND",
        courierId: String(p.courierId),
        courierName: String(courier.name ?? ""),
        courierStartLat: startLat,
        courierStartLng: startLng,
        courierLat: startLat,
        courierLng: startLng,
        takenAt: now,
        updatedAt: now,
      }, now);
      if (typeof order.senderId === "string" && order.senderId) {
        await addNotification(supabase, order.senderId, "notif_courier_found", now);
      }
      await addNotification(supabase, String(p.courierId), "notif_order_assigned", now);
      const previousCourierId = typeof order.courierId === "string" ? order.courierId : "";
      await addHistory(
        supabase, String(p.orderId),
        previousCourierId && previousCourierId !== String(p.courierId) ? "history_courier_reassigned" : "history_courier_assigned",
        String(courier.name ?? ""), now,
      );
      return { ok: true };
    }

    case "return_to_available": {
      const order = await readOrder(String(p.orderId));
      if (!order) return { ok: false, error: "order_not_found" };
      await writeRecord(supabase, "orders", String(p.orderId), {
        ...order,
        status: "SEARCHING",
        courierId: null,
        courierName: null,
        courierProgress: 0,
        updatedAt: now,
      }, now);
      await addHistory(supabase, String(p.orderId), "history_order_returned", "", now);
      return { ok: true };
    }

    case "delete_order":
    case "restore_order": {
      const order = await readOrder(String(p.orderId));
      if (!order) return { ok: false, error: "order_not_found" };
      await writeRecord(supabase, "orders", String(p.orderId), {
        ...order,
        deleted: op === "delete_order",
        updatedAt: now,
      }, now);
      await addHistory(
        supabase, String(p.orderId),
        op === "delete_order" ? "history_order_deleted" : "history_order_restored", "", now,
      );
      return { ok: true };
    }

    case "edit_order": {
      const order = await readOrder(String(p.orderId));
      if (!order) return { ok: false, error: "order_not_found" };
      const oldTariff = String(order.tariff ?? "WALK");
      const price = Number(p.price ?? 0) || 0;
      const newTariff = price > 0 && price !== order.tariff?.price
        ? (price <= 25 ? "WALK" : "AUTO")
        : oldTariff;
      const changes: string[] = [];
      const pick = (next: unknown, old: unknown, key: string) => {
        if (next !== undefined && next !== null && next !== old) changes.push(key);
        return next;
      };
      const updated: Data = {
        ...order,
        fromAddress: pick(p.fromAddress, order.fromAddress, "from_address") ?? order.fromAddress,
        toAddress: pick(p.toAddress, order.toAddress, "to_address") ?? order.toAddress,
        senderPhone: pick(p.senderPhone, order.senderPhone, "sender_phone") ?? order.senderPhone,
        recipientName: pick(p.recipientName, order.recipientName, "recipient_name") ?? "",
        recipientPhone: pick(p.recipientPhone, order.recipientPhone, "recipient_phone") ?? order.recipientPhone,
        description: pick(p.description, order.description, "description") ?? "",
        tariff: newTariff,
        paymentMethod: pick(p.paymentMethod, order.paymentMethod, "payment_method") ?? order.paymentMethod,
        note: pick(p.note, order.note, "note") ?? "",
        updatedAt: now,
      };
      await writeRecord(supabase, "orders", String(p.orderId), updated, now);
      if (changes.length > 0) {
        await addHistory(supabase, String(p.orderId), "history_admin_edited", changes.join(", "), now);
      }
      return { ok: true };
    }

    // ---------- Couriers ----------
    case "approve_verification":
    case "reject_verification": {
      const user = await readUser(String(p.courierId));
      if (!user) return { ok: false, error: "user_not_found" };
      const updated: Data = { ...user };
      if (op === "approve_verification") {
        updated.verification = "APPROVED";
      } else {
        updated.verification = "REJECTED";
        const reason = String(p.reason ?? "").trim();
        if (reason) updated.verificationRejectionReason = reason;
        else updated.verificationRejectionReason = null;
      }
      await writeRecord(supabase, "users", String(p.courierId), updated, now);
      if (op === "approve_verification") {
        await addNotification(supabase, String(p.courierId), "notif_verified", now);
      }
      return { ok: true };
    }

    case "block_courier":
    case "unblock_courier": {
      const user = await readUser(String(p.courierId));
      if (!user) return { ok: false, error: "user_not_found" };
      const updated: Data = { ...user };
      if (op === "block_courier") {
        const hours = Number(p.hours ?? 24) || 24;
        const reason = String(p.reason ?? "").trim();
        updated.isBlocked = true;
        updated.blockedUntil = now + hours * 3_600_000;
        updated.blockedAt = now;
        if (reason) updated.blockReason = reason; else updated.blockReason = null;
        updated.online = false;
      } else {
        updated.isBlocked = false;
        updated.blockedUntil = 0;
        updated.blockedAt = 0;
        updated.blockReason = null;
      }
      await writeRecord(supabase, "users", String(p.courierId), updated, now);
      return { ok: true };
    }

    case "update_user": {
      const user = await readUser(String(p.userId));
      if (!user) return { ok: false, error: "user_not_found" };
      const updated: Data = { ...user };
      for (const field of ["name", "whatsapp", "telegram", "workPhone"]) {
        if (typeof p[field] === "string") updated[field] = (p[field] as string).trim();
      }
      await writeRecord(supabase, "users", String(p.userId), updated, now);
      return { ok: true };
    }

    case "approve_deletion": {
      const user = await readUser(String(p.userId));
      if (!user) return { ok: true };
      // Tombstone — exactly what every device's sync handler expects for a deleted account.
      await writeRecord(supabase, "users", String(p.userId), { deleted: true }, now);
      return { ok: true };
    }

    // ---------- Money ----------
    case "approve_topup": {
      const topUpId = String(p.topUpId);
      const topUp = await readRecord(supabase, "topups", topUpId);
      if (!topUp) return { ok: false, error: "topup_not_found" };
      if (topUp.status === "APPROVED") return { ok: true, detail: "already_approved" };
      const amount = Number(p.approvedAmount ?? topUp.amount ?? 0) || 0;
      await writeRecord(supabase, "topups", topUpId, {
        ...topUp,
        status: "APPROVED",
        approvedAmount: amount,
        reviewedAt: now,
        reviewedBy: REVIEWER,
      }, now);
      const courier = typeof topUp.courierId === "string" ? await readUser(topUp.courierId) : null;
      if (courier) {
        const debt = Number(courier.debt ?? 0);
        const newDebt = Math.max(0, debt - amount);
        const leftover = Math.max(0, amount - debt);
        await writeRecord(supabase, "users", String(topUp.courierId), {
          ...courier,
          debt: newDebt,
          balance: Number(courier.balance ?? 0) + leftover,
        }, now);
        const txId = crypto.randomUUID();
        await writeRecord(supabase, "transactions", txId, {
          id: txId, courierId: topUp.courierId, type: "TOPUP",
          amount, description: "Пополнение баланса", timestamp: now,
        }, now);
        await addNotification(supabase, String(topUp.courierId), "notif_payment_ok", now);
      }
      return { ok: true };
    }

    case "reject_topup": {
      const topUpId = String(p.topUpId);
      const topUp = await readRecord(supabase, "topups", topUpId);
      if (!topUp) return { ok: false, error: "topup_not_found" };
      if (topUp.status !== "PENDING") return { ok: true, detail: "already_reviewed" };
      const reason = String(p.reason ?? "").trim();
      await writeRecord(supabase, "topups", topUpId, {
        ...topUp,
        status: "REJECTED",
        rejectionReason: reason || null,
        reviewedAt: now,
        reviewedBy: REVIEWER,
      }, now);
      const txId = crypto.randomUUID();
      await writeRecord(supabase, "transactions", txId, {
        id: txId, courierId: topUp.courierId, type: "REJECTED",
        amount: Number(topUp.amount ?? 0), description: "Отклонённый платёж", timestamp: now,
      }, now);
      if (typeof topUp.courierId === "string") {
        await addNotification(supabase, topUp.courierId, "notif_payment_rejected", now);
      }
      return { ok: true };
    }

    // ---------- Support ----------
    case "reply_support": {
      const threadId = String(p.threadId ?? "");
      const text = String(p.text ?? "").trim();
      if (!threadId || !text) return { ok: false, error: "invalid_params" };
      const secret = p.secret === true;
      const id = crypto.randomUUID();
      await writeRecord(supabase, "messages", id, {
        id, threadId, fromAdmin: true, text, timestamp: now, readByAdmin: true, secret,
      }, now);
      // Recovery threads (password restoration chats) get a status on the ticket.
      if (threadId.startsWith("recovery-")) {
        const ticket = await readRecord(supabase, "recovery", threadId);
        if (ticket) {
          await writeRecord(supabase, "recovery", threadId, { ...ticket, status: "OPEN", lastAdminAt: now }, now);
        }
      } else {
        await addNotification(supabase, threadId, "support_new_admin_message", now);
      }
      return { ok: true };
    }

    case "set_recovery_status": {
      const threadId = String(p.threadId ?? "");
      const status = String(p.status ?? "");
      if (!threadId.startsWith("recovery-") || !["NEW", "OPEN", "RESOLVED"].includes(status)) {
        return { ok: false, error: "invalid_params" };
      }
      const ticket = await readRecord(supabase, "recovery", threadId);
      if (!ticket) return { ok: false, error: "not_found" };
      await writeRecord(supabase, "recovery", threadId, { ...ticket, status }, now);
      return { ok: true };
    }

    // ---------- Courier applications & passwords (canonical logic in bot-registration) ----------
    case "approve_application": {
      const result = await callBotInternal({ action: "internal_approve", appId: String(p.appId ?? ""), adminName });
      if (result.ok === true) return { ok: true, password: String(result.password ?? ""), courierCode: String(result.courierCode ?? "") } as OpResult;
      return { ok: false, error: String(result.error ?? "internal_error") };
    }

    case "reject_application": {
      const result = await callBotInternal({ action: "internal_reject", appId: String(p.appId ?? ""), reason: String(p.reason ?? "").trim(), adminName });
      if (result.ok === true) return { ok: true };
      return { ok: false, error: String(result.error ?? "internal_error") };
    }

    case "generate_password": {
      const userId = String(p.userId ?? "");
      const user = await readUser(userId);
      if (!user) return { ok: false, error: "courier_not_found" };
      const result = await callBotInternal({ action: "internal_new_password", userId, adminName });
      if (result.ok === true) return { ok: true, password: String(result.password ?? "") } as OpResult;
      return { ok: false, error: String(result.error ?? "internal_error") };
    }

    case "get_photo_url": {
      // Private bucket courier-docs — short-lived signed URL for the panel.
      const path = String(p.path ?? "").replace(/^\/+/, "");
      if (!path || path.includes("..")) return { ok: false, error: "invalid_params" };
      const { data, error } = await supabase.storage.from("courier-docs").createSignedUrl(path, 600);
      if (error || !data) return { ok: false, error: "photo_not_found" };
      return { ok: true, url: data.signedUrl } as OpResult;
    }

    case "mark_thread_read": {
      const threadId = String(p.threadId ?? "");
      if (!threadId) return { ok: false, error: "invalid_params" };
      const { data } = await supabase
        .from("records")
        .select("record_id, data")
        .eq("collection", "messages");
      const rows = (data ?? []) as { record_id: string; data: Data }[];
      for (const row of rows) {
        const m = (row.data ?? {}) as Data;
        if (m.threadId !== threadId || m.fromAdmin === true || m.readByAdmin === true) continue;
        await writeRecord(supabase, "messages", row.record_id, { ...m, readByAdmin: true }, now);
      }
      return { ok: true };
    }

    case "mark_notifications_read": {
      const ids = Array.isArray(p.ids) ? p.ids.map(String) : [];
      for (const id of ids) {
        const n = await readRecord(supabase, "admin_notifications", id);
        if (!n || n.read === true) continue;
        await writeRecord(supabase, "admin_notifications", id, { ...n, read: true }, now);
      }
      return { ok: true };
    }

    // ---------- Settings ----------
    case "update_social_links": {
      const current = (await readRecord(supabase, "social_links", "main")) ?? {};
      const links = (p.socialLinks ?? {}) as Data;
      await writeRecord(supabase, "social_links", "main", { ...current, ...links }, now);
      return { ok: true };
    }

    case "update_payment_settings": {
      const current = (await readRecord(supabase, "payment_settings", "main")) ?? {};
      await writeRecord(supabase, "payment_settings", "main", {
        ...current,
        cardNumber: String(p.cardNumber ?? current.cardNumber ?? ""),
        bankName: String(p.bankName ?? current.bankName ?? ""),
      }, now);
      return { ok: true };
    }

    case "update_order_settings": {
      // Delivery prices (somonis) and the company commission per completed
      // order. Mobile apps pull this record and use it everywhere a price or
      // commission is shown/charged.
      const clamp = (raw: unknown, fallback: number, min: number, max: number) => {
        const n = Number(raw);
        if (!Number.isFinite(n)) return fallback;
        return Math.min(max, Math.max(min, Math.round(n * 10) / 10));
      };
      const current = (await readRecord(supabase, "order_settings", "main")) ?? {};
      // Admin can turn the moto/auto tariffs off — then senders can only order walk delivery.
      const boolOf = (raw: unknown, fallback: boolean) => (typeof raw === "boolean" ? raw : fallback);
      await writeRecord(supabase, "order_settings", "main", {
        ...current,
        walkPrice: clamp(p.walkPrice, Number(current.walkPrice ?? 25), 1, 1000),
        motoPrice: clamp(p.motoPrice, Number(current.motoPrice ?? 28), 1, 1000),
        autoPrice: clamp(p.autoPrice, Number(current.autoPrice ?? 30), 1, 1000),
        multiPrice: clamp(p.multiPrice, Number(current.multiPrice ?? 25), 1, 1000),
        multiWalkPrice: clamp(p.multiWalkPrice, Number(current.multiWalkPrice ?? 25), 1, 1000),
        multiMotoPrice: clamp(p.multiMotoPrice, Number(current.multiMotoPrice ?? 28), 1, 1000),
        multiAutoPrice: clamp(p.multiAutoPrice, Number(current.multiAutoPrice ?? 30), 1, 1000),
        commission: clamp(p.commission, Number(current.commission ?? 2.5), 0, 100),
        motoEnabled: boolOf(p.motoEnabled, current.motoEnabled !== false),
        autoEnabled: boolOf(p.autoEnabled, current.autoEnabled !== false),
      }, now);
      return { ok: true };
    }

    case "update_app_status": {
      // Maintenance mode for the two mobile apps, separately for senders and
      // couriers. While the flag is on, the app shows a blocking notice
      // (one of 3 preset texts) instead of the normal UI.
      const boolOf2 = (raw: unknown, fallback: boolean) => (typeof raw === "boolean" ? raw : fallback);
      const clampInt = (raw: unknown, fallback: number, min: number, max: number) => {
        const n = Number(raw);
        if (!Number.isFinite(n)) return fallback;
        return Math.min(max, Math.max(min, Math.round(n)));
      };
      const status = (await readRecord(supabase, "app_status", "main")) ?? {};
      await writeRecord(supabase, "app_status", "main", {
        ...status,
        senderMaintenance: boolOf2(p.senderMaintenance, status.senderMaintenance === true),
        senderMessage: clampInt(p.senderMessage, Number(status.senderMessage ?? 1), 1, 3),
        courierMaintenance: boolOf2(p.courierMaintenance, status.courierMaintenance === true),
        courierMessage: clampInt(p.courierMessage, Number(status.courierMessage ?? 1), 1, 3),
      }, now);
      return { ok: true };
    }

    default:
      return { ok: false, error: "unknown_op" };
  }
}

// ---------- Entry point ----------

async function proxyToWorker(path: string, body: Data): Promise<Response> {
  const resp = await fetch(`${WORKER_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await resp.text();
  try {
    return json(JSON.parse(text), resp.status);
  } catch {
    return json({ error: "worker_unavailable" }, 502);
  }
}

async function pullRecords(supabase: Supabase, lastVersion: number): Promise<Response> {
  const records: PullRow[] = [];
  let cursor = lastVersion;
  while (true) {
    const { data, error } = await supabase
      .from("records")
      .select("collection, record_id, client_updated_at, data, version")
      .gt("version", cursor)
      .order("version", { ascending: true })
      .limit(PAGE_SIZE);
    if (error) return json({ error: "pull_failed", detail: error.message }, 500);
    if (!data || data.length === 0) break;
    for (const row of data as PullRow[]) {
      records.push({
        collection: row.collection,
        record_id: row.record_id,
        client_updated_at: row.client_updated_at,
        data: row.collection === "users" ? stripSecrets(row.data) : row.data,
        version: row.version,
      });
      cursor = row.version;
    }
    if (data.length < PAGE_SIZE) break;
  }
  const { data: maxRows } = await supabase
    .from("records")
    .select("version")
    .order("version", { ascending: false })
    .limit(1);
  return json({ version: cursor, serverVersion: Number(maxRows?.[0]?.version ?? 0), records });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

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

  // --- Public: request a login code (delivered by the Telegram bot via the Worker) ---
  if (action === "request_code") {
    const phone = String(body.phone ?? "");
    if (normalizePhone(phone).length < 4) return json({ error: "invalid_phone" }, 400);
    return proxyToWorker("/api/request-code", { phone });
  }

  // --- Public: verify code + master code, issue session token ---
  if (action === "verify") {
    const phone = String(body.phone ?? "");
    const code = String(body.code ?? "");
    const masterCode = String(body.masterCode ?? "");
    if (normalizePhone(phone).length < 4) return json({ error: "invalid_phone" }, 400);
    if (masterCode !== MASTER_CODE) return json({ ok: false, error: "invalid_master_code" });

    const checkResp = await proxyToWorker("/api/verify-code", { phone, code });
    if (!checkResp.ok) return json({ ok: false, error: "verification_unavailable" }, 502);
    const check = await checkResp.json() as { valid?: boolean; error?: string };
    if (!check.valid) return json({ ok: false, error: check.error === "not_found" ? "code_not_requested" : "invalid_code" });

    const admin = await findAdmin(supabase, phone);
    if (!admin) return json({ ok: false, error: "not_admin" });

    return json({
      ok: true,
      token: await issueToken(phone),
      admin: { id: admin.id ?? "", name: String(admin.name ?? "") },
    });
  }

  // --- Everything below requires a valid session token ---
  const session = await readToken(String(body.token ?? ""));
  if (!session) return json({ error: "unauthorized" }, 401);

  if (action === "pull") {
    const lastVersion = typeof body.lastVersion === "number" && body.lastVersion > 0 ? body.lastVersion : 0;
    return pullRecords(supabase, lastVersion);
  }

  if (action === "op") {
    const result = await runOp(supabase, String(body.op ?? ""), (body.params ?? {}) as Data, `Админ ${session.phone}`);
    return json(result, result.ok ? 200 : 400);
  }

  return json({ error: "unknown_action" }, 400);
});
