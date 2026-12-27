import type { SyncResponse, User } from "./types";

const SUPABASE_URL = "https://mrdvfhicgecaobahxvul.supabase.co";
/** Publishable (anon) key — the same public key the phone apps ship with. */
const ANON_KEY = "sb_publishable_h26iYaVvi_dFfMapZxfVuw_f4qUdc0o";
const WORKER_URL = "https://nur-dostavka-backend.rork.app";

export interface PushRecord {
  collection: string;
  recordId: string;
  clientUpdatedAt: number;
  data: Record<string, unknown>;
}

async function postJson<T>(url: string, body: unknown, withKey: boolean): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (withKey) headers.apikey = ANON_KEY;
  const resp = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) });
  const data = (await resp.json().catch(() => ({}))) as T;
  if (!resp.ok) {
    const err = (data as { error?: string })?.error ?? `http_${resp.status}`;
    throw new Error(err);
  }
  return data;
}

/**
 * Push local changes + pull everything newer than lastVersion.
 * Same call the Android apps make; falls back to the Worker proxy when the
 * direct route to supabase.co is blocked on the user's network.
 */
export async function sync(lastVersion: number, pushes: PushRecord[]): Promise<SyncResponse> {
  try {
    return await postJson<SyncResponse>(`${SUPABASE_URL}/functions/v1/sync`, { lastVersion, pushes }, true);
  } catch {
    return await postJson<SyncResponse>(`${WORKER_URL}/api/sync`, { lastVersion, pushes }, false);
  }
}

export interface RequestCodeResult {
  success?: boolean;
  sent?: "sms" | "telegram" | "need_link";
  botUrl?: string | null;
  error?: string;
}

export function requestCode(phone: string): Promise<RequestCodeResult> {
  return postJson<RequestCodeResult>(`${WORKER_URL}/api/request-code`, { phone, via: "sms" }, false);
}

export function verifyCode(phone: string, code: string): Promise<{ valid?: boolean; error?: string }> {
  return postJson(`${WORKER_URL}/api/verify-code`, { phone, code }, false);
}

const COURIER_AUTH = `${SUPABASE_URL}/functions/v1/courier-auth`;

export interface CourierLoginResult {
  ok: boolean;
  user?: User;
  recordId?: string;
  error?: string;
  minutes?: number;
}

export function courierLogin(phone: string, password: string): Promise<CourierLoginResult> {
  return postJson<CourierLoginResult>(COURIER_AUTH, { action: "login", phone, password }, true);
}

export interface RecoveryMessage {
  id: string;
  fromAdmin: boolean;
  text: string;
  timestamp: number;
  secret: boolean;
  consumed: boolean;
}

export function recoveryGet(phone: string): Promise<{ ok: boolean; messages: RecoveryMessage[]; status: string }> {
  return postJson(COURIER_AUTH, { action: "recovery_get", phone }, true);
}

export function recoverySend(phone: string, text: string): Promise<{ ok: boolean; error?: string }> {
  return postJson(COURIER_AUTH, { action: "recovery_send", phone, text }, true);
}

export function consumeSecret(phone: string): Promise<{ ok: boolean }> {
  return postJson(COURIER_AUTH, { action: "consume_secret", phone }, true);
}

/** Uploads a (downscaled) photo; returns its permanent public URL. */
export async function uploadPhoto(dataUrl: string): Promise<string> {
  const resp = await postJson<{ ok?: boolean; url?: string; error?: string }>(
    `${SUPABASE_URL}/functions/v1/photo-api`,
    { dataBase64: dataUrl },
    true,
  );
  if (!resp.url) throw new Error(resp.error ?? "upload_failed");
  return resp.url;
}

/** Shrinks a picked image to max 1280px JPEG so uploads stay fast on mobile data. */
export function downscaleImage(file: File, maxSide = 1280): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error("canvas"));
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    img.src = url;
  });
}

/** Last 9 digits — the canonical phone key used across all Nur Dostavka services. */
export function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "").slice(-9);
}

export function fullPhone(nineDigits: string): string {
  return `+992${normalizePhone(nineDigits)}`;
}

export function uid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}
