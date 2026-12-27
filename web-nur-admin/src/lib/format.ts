import { format, isToday, isYesterday } from "date-fns";
import { ru } from "date-fns/locale";
import type { AdminNotificationType, Order, OrderSettings, OrderStatus, User, Verification } from "./types";

export const DEFAULT_PRICING: OrderSettings = {
  walkPrice: 25,
  motoPrice: 28,
  autoPrice: 30,
  multiPrice: 25,
  multiWalkPrice: 25,
  multiMotoPrice: 28,
  multiAutoPrice: 30,
  commission: 2.5,
  motoEnabled: true,
  autoEnabled: true,
};

export const STATUS_LABEL: Record<OrderStatus, string> = {
  SEARCHING: "Поиск курьера",
  FOUND: "Курьер принял",
  GOING: "Едет за посылкой",
  PICKED_UP: "Забран",
  IN_TRANSIT: "В пути",
  DELIVERED: "Доставлен",
  COMPLETED: "Завершён",
  CANCELLED: "Отменён",
};

export const ACTIVE_STATUSES: OrderStatus[] = ["FOUND", "GOING", "PICKED_UP", "IN_TRANSIT"];
export const DONE_STATUSES: OrderStatus[] = ["DELIVERED", "COMPLETED"];

export const VERIFICATION_LABEL: Record<Verification, string> = {
  NOT_STARTED: "Не пройдена",
  PENDING: "На проверке",
  APPROVED: "Подтверждена",
  REJECTED: "Отклонена",
};

export const HISTORY_LABEL: Record<string, string> = {
  history_order_created: "Заказ создан отправителем",
  history_courier_assigned: "Курьер принял заказ",
  history_courier_reassigned: "Курьер переназначен",
  history_courier_going: "Курьер едет за посылкой",
  history_order_picked_up: "Заказ забран курьером",
  history_order_delivered: "Заказ доставлен",
  history_order_cancelled: "Заказ отменён",
  history_admin_cancelled: "Администратор отменил заказ",
  history_admin_edited: "Администратор изменил заказ",
  history_order_returned: "Заказ возвращён в доступные",
  history_order_deleted: "Заказ удалён",
  history_order_restored: "Заказ восстановлен",
  history_courier_cancelled: "Курьер отменил заказ",
  history_courier_at_location: "Курьер на месте",
};

export const ADMIN_NOTIF_LABEL: Record<string, string> = {
  admin_notif_msg_courier: "Новое сообщение от курьера",
  admin_notif_msg_sender: "Новое сообщение от отправителя",
  admin_notif_payment_title: "Новая оплата задолженности",
  admin_notif_verification_title: "Новая заявка на верификацию",
  admin_notif_order_created: "Новый заказ",
  admin_notif_order_taken: "Курьер взял заказ",
  admin_notif_order_cancelled: "Заказ отменён",
  admin_notif_order_delivered: "Заказ доставлен",
  admin_delete_request_title: "Запрос на удаление аккаунта",
};

export const NOTIF_TYPE_LABEL: Record<AdminNotificationType, string> = {
  SUPPORT_COURIER: "Поддержка",
  SUPPORT_SENDER: "Поддержка",
  PAYMENT: "Оплата",
  VERIFICATION: "Верификация",
  ORDER_CREATED: "Заказ",
  ORDER_TAKEN: "Заказ",
  ORDER_CANCELLED: "Заказ",
  ORDER_DELIVERED: "Заказ",
  DELETE_REQUEST: "Удаление",
};

/** Price per delivery inside a multi-order for the chosen tariff (admin-editable). */
export function multiTariffPrice(t: Order["tariff"], s: OrderSettings): number {
  if (t === "MOTO") return s.multiMotoPrice;
  if (t === "AUTO") return s.multiAutoPrice;
  return s.multiWalkPrice;
}

export function orderPrice(o: Order, s: OrderSettings = DEFAULT_PRICING): number {
  // Admin's manual price (any amount) always wins
  if (o.price != null) return o.price;
  if (o.multiOrderId) return multiTariffPrice(o.tariff ?? "WALK", s);
  if (o.tariff === "AUTO") return s.autoPrice;
  if (o.tariff === "MOTO") return s.motoPrice;
  return s.walkPrice;
}

/** Short tariff label with emoji for lists and details. */
export function tariffLabel(tariff: "WALK" | "BIKE" | "MOTO" | "AUTO"): string {
  return tariff === "AUTO" ? "🚗 Авто" : tariff === "MOTO" ? "🏍️ Мото" : tariff === "BIKE" ? "🚲 Велосипед" : "🚶 Пешком";
}

/** Transport emoji for a courier. */
export function transportEmoji(type: string | null | undefined): string {
  return type === "AUTO" ? "🚗" : type === "MOTO" ? "🏍️" : type === "BIKE" ? "🚲" : "🚶";
}

export function money(n: number | undefined | null): string {
  const v = Number(n ?? 0);
  return `${v.toLocaleString("ru-RU", { maximumFractionDigits: 2 })} смн`;
}

export function when(ts: number | undefined | null): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (isToday(d)) return `сегодня, ${format(d, "HH:mm")}`;
  if (isYesterday(d)) return `вчера, ${format(d, "HH:mm")}`;
  return format(d, "d MMM, HH:mm", { locale: ru });
}

export function shortTime(ts: number): string {
  const d = new Date(ts);
  return isToday(d) ? format(d, "HH:mm") : format(d, "d MMM", { locale: ru });
}

export function isBlocked(u: User): boolean {
  return !!u.isBlocked && (u.blockedUntil ?? 0) > Date.now();
}

export function initials(name: string | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

export function phoneDigits(p: string | undefined | null): string {
  return (p ?? "").replace(/\D/g, "");
}
