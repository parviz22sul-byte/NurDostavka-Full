import type { PullRecord } from "./types";

const SUPABASE_URL = "https://mrdvfhicgecaobahxvul.supabase.co";
/** Publishable (anon) key — safe for the browser; every admin action is checked server-side by session token. */
const ANON_KEY = "sb_publishable_h26iYaVvi_dFfMapZxfVuw_f4qUdc0o";
const ENDPOINT = `${SUPABASE_URL}/functions/v1/admin-api`;

export class UnauthorizedError extends Error {
  constructor() {
    super("unauthorized");
  }
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  let resp: Response;
  try {
    resp = await fetch(ENDPOINT, {
      method: "POST",
      headers: { apikey: ANON_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("network");
  }
  if (resp.status === 401) throw new UnauthorizedError();
  const data = (await resp.json().catch(() => ({}))) as T;
  return data;
}

export interface RequestCodeResult {
  success?: boolean;
  sent?: "telegram" | "need_link";
  botUrl?: string | null;
  error?: string;
}

export interface VerifyResult {
  ok: boolean;
  token?: string;
  admin?: { id: string; name: string };
  error?: string;
}

export interface PullResult {
  version: number;
  serverVersion: number;
  records: PullRecord[];
  error?: string;
}

export interface OpResult {
  ok: boolean;
  error?: string;
  detail?: string;
  // approve_application / generate_password return the one-time password
  password?: string;
  courierCode?: string;
  // get_photo_url returns a short-lived signed URL
  url?: string;
}

export const api = {
  requestCode: (phone: string) => call<RequestCodeResult>({ action: "request_code", phone }),
  verify: (phone: string, code: string, masterCode: string) =>
    call<VerifyResult>({ action: "verify", phone, code, masterCode }),
  pull: (token: string, lastVersion: number) => call<PullResult>({ action: "pull", token, lastVersion }),
  op: (token: string, op: string, params: Record<string, unknown>) =>
    call<OpResult>({ action: "op", token, op, params }),
};

const ERROR_TEXT: Record<string, string> = {
  network: "Нет связи с сервером. Проверьте интернет.",
  application_not_found: "Заявка не найдена",
  already_reviewed: "Заявка уже обработана",
  phone_taken: "Этот телефон уже зарегистрирован как курьер",
  photo_not_found: "Файл не найден",
  bad_application: "Заявка повреждена",
  invalid_phone: "Неверный номер телефона",
  invalid_master_code: "Неверный мастер-код",
  invalid_code: "Неверный код из Телеграм",
  code_not_requested: "Сначала запросите код",
  not_admin: "Этот номер не является номером администратора",
  verification_unavailable: "Сервис кодов недоступен, попробуйте позже",
  order_not_found: "Заказ не найден",
  courier_not_found: "Курьер не найден",
  user_not_found: "Пользователь не найден",
  topup_not_found: "Пополнение не найдено",
  invalid_params: "Заполните все поля",
  unknown_op: "Неизвестная операция",
};

/** Human-readable Russian message for an API error code. */
export function errorText(code?: string): string {
  return (code && ERROR_TEXT[code]) || "Что-то пошло не так. Попробуйте ещё раз.";
}
