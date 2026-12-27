import type { MultiOrderStatus, Order, OrderSettings, OrderStatus, Tariff } from "./types";

export const MULTI_STATUS_LABEL: Record<MultiOrderStatus, string> = {
  SEARCHING: "Ищем курьера",
  IN_PROGRESS: "В работе",
  COMPLETED: "Завершён",
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  SEARCHING: "Ищем курьера",
  FOUND: "Курьер найден",
  GOING: "Курьер едет за посылкой",
  PICKED_UP: "Посылка забрана",
  IN_TRANSIT: "В пути к получателю",
  DELIVERED: "Доставлено",
  COMPLETED: "Доставлено",
  CANCELLED: "Отменён",
};

export const STATUS_TONE: Record<OrderStatus, "gold" | "navy" | "success" | "muted" | "danger"> = {
  SEARCHING: "gold",
  FOUND: "navy",
  GOING: "navy",
  PICKED_UP: "navy",
  IN_TRANSIT: "navy",
  DELIVERED: "success",
  COMPLETED: "success",
  CANCELLED: "danger",
};

export const TARIFF_LABEL: Record<Tariff, string> = {
  WALK: "Пешком",
  MOTO: "Мото",
  AUTO: "Авто",
};

export const TARIFF_EMOJI: Record<Tariff, string> = {
  WALK: "🚶",
  MOTO: "🏍️",
  AUTO: "🚗",
};

export const ACTIVE_STATUSES: OrderStatus[] = ["SEARCHING", "FOUND", "GOING", "PICKED_UP", "IN_TRANSIT"];
export const isActive = (o: Order): boolean => ACTIVE_STATUSES.includes(o.status);
export const isFinished = (o: Order): boolean =>
  o.status === "COMPLETED" || o.status === "DELIVERED" || o.status === "CANCELLED";

export function tariffPrice(t: Tariff, s: OrderSettings): number {
  if (t === "MOTO") return s.motoPrice;
  if (t === "AUTO") return s.autoPrice;
  return s.walkPrice;
}

export function tariffEnabled(t: Tariff, s: OrderSettings): boolean {
  if (t === "MOTO") return s.motoEnabled;
  if (t === "AUTO") return s.autoEnabled;
  return true;
}

/** Same rule as Order.displayPrice() on Android: admin override, else the tariff price. */
/** Price per delivery inside a multi-order for the chosen tariff (admin-editable). */
export function multiTariffPrice(t: Tariff, s: OrderSettings): number {
  if (t === "MOTO") return s.multiMotoPrice;
  if (t === "AUTO") return s.multiAutoPrice;
  return s.multiWalkPrice;
}

export function orderPrice(o: Order, s: OrderSettings): number {
  if (typeof o.price === "number") return o.price;
  if (o.multiOrderId) return multiTariffPrice(o.tariff ?? "WALK", s);
  return tariffPrice(o.tariff ?? "WALK", s);
}

/** True when the text hides a phone number — senders must use the phone field instead. */
export function containsPhone(text: string): boolean {
  return /\d{9}/.test(text.replace(/[\s\-().]/g, ""));
}

export function money(n: number): string {
  const v = Math.round(n * 100) / 100;
  return `${v.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} с.`;
}

export function timeAgo(ts: number, now: number = Date.now()): string {
  const diff = Math.max(0, now - ts);
  const m = Math.floor(diff / 60000);
  if (m < 1) return "только что";
  if (m < 60) return `${m} мин назад`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} ч назад`;
  return dateTime(ts);
}

export function dateTime(ts: number): string {
  return new Date(ts).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function clock(ts: number): string {
  return new Date(ts).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

export function prettyPhone(phone: string): string {
  const d = phone.replace(/\D/g, "").slice(-9);
  if (d.length !== 9) return phone;
  return `+992 ${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7)}`;
}

export const HISTORY_LABEL: Record<string, string> = {
  history_order_created: "Заказ создан",
  history_courier_assigned: "Курьер принял заказ",
  history_courier_going: "Курьер едет за посылкой",
  history_order_picked_up: "Посылка у курьера",
  history_courier_at_location: "Курьер на месте",
  history_order_delivered: "Заказ доставлен",
  history_order_cancelled: "Заказ отменён",
  history_courier_cancelled: "Курьер отменил заказ",
  history_order_edited: "Заказ изменён",
  history_courier_changed: "Курьер заменён",
  history_returned_to_search: "Заказ снова в поиске",
};

export const NOTIF_LABEL: Record<string, string> = {
  notif_order_created: "Заказ создан — ищем курьера",
  notif_courier_found: "Курьер найден!",
  notif_courier_heading: "Курьер едет за посылкой",
  notif_picked_up: "Посылка у курьера, едет к получателю",
  notif_courier_at_location: "Курьер на месте",
  notif_completed: "Заказ доставлен",
  notif_order_cancelled: "Заказ отменён",
  notif_verified: "Верификация пройдена",
};
