/**
 * Business operations — exact web ports of the Android AppViewModel logic so
 * that an order created on the web behaves identically on phones and in the
 * admin panel (same records, histories, notifications, commission).
 */
import { cloud } from "./cloud";
import { normalizePhone, uid } from "./api";
import { multiTariffPrice } from "./format";
import {
  DEFAULT_ORDER_SETTINGS,
  DUSHANBE_LAT,
  DUSHANBE_LNG,
  MAX_DEBT,
  type AdminNotificationType,
  type AppNotification,
  type ChatMessage,
  type MultiOrder,
  type Order,
  type OrderChatMessage,
  type OrderHistoryEntry,
  type OrderSettings,
  type Role,
  type Tariff,
  type TopUp,
  type Transaction,
  type User,
} from "./types";

const asRecord = (v: object): Record<string, unknown> => v as unknown as Record<string, unknown>;

function orderSettings(): OrderSettings {
  return { ...DEFAULT_ORDER_SETTINGS, ...(cloud.get<Partial<OrderSettings>>("order_settings", "main") ?? {}) };
}

function addHistory(orderId: string, actionKey: string, actor: User, details = ""): void {
  const e: OrderHistoryEntry = {
    id: uid(),
    orderId,
    timestamp: Date.now(),
    actionKey,
    details,
    actorName: actor.name,
    actorRole: actor.role,
  };
  cloud.put("order_history", e.id, asRecord(e));
}

function notify(userId: string, titleKey: string): void {
  const n: AppNotification = { id: uid(), userId, titleKey, timestamp: Date.now(), read: false };
  cloud.put("notifications", n.id, asRecord(n));
}

function notifyAdmin(type: AdminNotificationType, titleKey: string, body: string, targetId: string): void {
  const id = uid();
  cloud.put("admin_notifications", id, {
    id,
    type,
    titleKey,
    body,
    targetId,
    timestamp: Date.now(),
    read: false,
  });
}

function saveOrder(o: Order): void {
  cloud.put("orders", o.id, asRecord(o));
}

function saveUser(u: User): void {
  cloud.put("users", u.id, asRecord(u));
}

export function findUserByPhone(phone: string, prefer?: Role): User | undefined {
  const n = normalizePhone(phone);
  const users = cloud
    .list<User>("users")
    .filter((u) => u && !u.deleted && u.role !== "ADMIN" && normalizePhone(String(u.phone ?? "")) === n);
  return (prefer ? users.find((u) => u.role === prefer) : undefined) ?? users[0];
}

// ---------------- Sender ----------------

export function registerSender(name: string, phone: string): User {
  const user: User = {
    id: uid(),
    role: "SENDER",
    name: name.trim() || "Отправитель",
    phone,
    passcode: "",
    language: "RU",
    verification: "NOT_STARTED",
    online: true,
    lastActiveAt: Date.now(),
    balance: 0,
    debt: 0,
    rating: 5,
    isBlocked: false,
    blockedUntil: 0,
    blockedAt: 0,
    offerAcceptedAt: Date.now(),
    offerAcceptedVersion: "web-1",
  };
  saveUser(user);
  return user;
}

export function updateProfile(user: User, patch: Partial<User>): void {
  saveUser({ ...user, ...patch });
}

export function markOnline(user: User, online: boolean): void {
  saveUser({ ...user, online, lastActiveAt: Date.now() });
}

export interface NewOrderInput {
  fromAddress: string;
  toAddress: string;
  description: string;
  weight: string;
  note: string;
  senderPhone: string;
  recipientPhone: string;
  recipientName: string;
  tariff: Tariff;
  photoUrl: string | null;
}

export function createOrder(user: User, input: NewOrderInput): Order {
  const now = Date.now();
  const count = cloud.list<Order>("orders").length;
  const order: Order = {
    id: uid(),
    number: `NUR-${1000 + count + 1}`,
    senderId: user.id,
    senderName: user.name,
    senderPhone: input.senderPhone,
    recipientPhone: input.recipientPhone,
    recipientName: input.recipientName,
    fromAddress: input.fromAddress.trim(),
    toAddress: input.toAddress.trim(),
    description: input.description.trim(),
    weight: input.weight.trim(),
    tariff: input.tariff,
    price: null,
    note: input.note.trim(),
    photoUrl: input.photoUrl,
    status: "SEARCHING",
    courierId: null,
    courierName: null,
    createdAt: now,
    updatedAt: now,
    takenAt: null,
    cancelReason: null,
    cancelReasonText: "",
    deleted: false,
    paymentMethod: "CASH",
    courierProgress: 0,
    fromLat: DUSHANBE_LAT,
    fromLng: DUSHANBE_LNG,
    toLat: DUSHANBE_LAT,
    toLng: DUSHANBE_LNG,
    courierLat: DUSHANBE_LAT,
    courierLng: DUSHANBE_LNG,
    courierStartLat: DUSHANBE_LAT,
    courierStartLng: DUSHANBE_LNG,
    completedAt: null,
    courierCancelledAt: null,
    multiOrderId: null,
  };
  saveOrder(order);
  addHistory(order.id, "history_order_created", user);
  notify(user.id, "notif_order_created");
  notifyAdmin("ORDER_CREATED", "admin_notif_order_created", `${order.number} — ${user.name}`, order.id);
  return order;
}

/** Sender cancels their own order (allowed only before the parcel is picked up). */
export function senderCancelOrder(user: User, order: Order, reason: "ADDRESS" | "OTHER", text: string): void {
  const now = Date.now();
  saveOrder({ ...order, status: "CANCELLED", cancelReason: reason, cancelReasonText: text.trim(), updatedAt: now });
  addHistory(order.id, "history_order_cancelled", user, reason === "ADDRESS" ? "cancel_address" : "cancel_other");
  refreshMultiStatus(order);
  if (order.courierId) notify(order.courierId, "notif_order_cancelled");
  notifyAdmin("ORDER_CANCELLED", "admin_notif_order_cancelled", `${order.number} — ${user.name}`, order.id);
}

// ---------------- Multi-orders ----------------

export interface MultiDeliveryInput {
  recipientPhone: string;
  toAddress: string;
  description: string;
  comment: string;
}

/**
 * Creates a multi-order with several sub-orders sharing the same pickup point —
 * a web port of AppViewModel.createMultiOrder (same numbering, histories, notifications).
 */
export function createMultiOrder(user: User, fromAddress: string, senderPhone: string, deliveries: MultiDeliveryInput[], tariff: Tariff = "WALK"): MultiOrder {
  const now = Date.now();
  const pricePerOrder = multiTariffPrice(tariff, orderSettings());
  const orderCount = cloud.list<Order>("orders").length;
  const multiCount = cloud.list<MultiOrder>("multi_orders").length;
  const multiId = uid();
  const orderIds: string[] = [];
  deliveries.forEach((d, i) => {
    const order: Order = {
      id: uid(),
      number: `NUR-${1000 + orderCount + i + 1}`,
      senderId: user.id,
      senderName: user.name,
      senderPhone,
      recipientName: "",
      recipientPhone: d.recipientPhone.trim(),
      fromAddress: fromAddress.trim(),
      toAddress: d.toAddress.trim(),
      description: d.description.trim(),
      weight: "",
      tariff,
      price: null,
      note: d.comment.trim(),
      photoUrl: null,
      status: "SEARCHING",
      courierId: null,
      courierName: null,
      createdAt: now,
      updatedAt: now,
      takenAt: null,
      cancelReason: null,
      cancelReasonText: "",
      deleted: false,
      paymentMethod: "CASH",
      courierProgress: 0,
      fromLat: DUSHANBE_LAT,
      fromLng: DUSHANBE_LNG,
      toLat: DUSHANBE_LAT,
      toLng: DUSHANBE_LNG,
      courierLat: DUSHANBE_LAT,
      courierLng: DUSHANBE_LNG,
      courierStartLat: DUSHANBE_LAT,
      courierStartLng: DUSHANBE_LNG,
      completedAt: null,
      courierCancelledAt: null,
      multiOrderId: multiId,
    };
    orderIds.push(order.id);
    saveOrder(order);
    addHistory(order.id, "history_order_created", user);
  });
  const multi: MultiOrder = {
    id: multiId,
    number: `MUR-${500 + multiCount + 1}`,
    senderId: user.id,
    senderName: user.name,
    senderPhone,
    fromAddress: fromAddress.trim(),
    fromLat: DUSHANBE_LAT,
    fromLng: DUSHANBE_LNG,
    orderIds,
    pricePerOrder,
    courierId: null,
    courierName: null,
    status: "SEARCHING",
    createdAt: now,
  };
  cloud.put("multi_orders", multi.id, asRecord(multi));
  notify(user.id, "notif_order_created");
  return multi;
}

/**
 * Courier takes an entire multi-order: every sub-order jumps to PICKED_UP
 * (all parcels are collected from the same point at once) — web port of
 * AppViewModel.takeMultiOrder. Re-syncs first to avoid two couriers racing.
 */
export async function takeMultiOrder(user: User, multiId: string): Promise<string | null> {
  const blocker = takeBlocker(user);
  if (blocker) return blocker;
  await cloud.syncNow();
  const multi = cloud.get<MultiOrder>("multi_orders", multiId);
  if (!multi) return "Мульти-заказ не найден";
  if (multi.status !== "SEARCHING") return "Этот мульти-заказ уже взял другой курьер";
  const now = Date.now();
  const startLat = DUSHANBE_LAT + (Math.random() - 0.5) * 0.02;
  const startLng = DUSHANBE_LNG + (Math.random() - 0.5) * 0.02;
  for (const oid of multi.orderIds) {
    const o = cloud.get<Order>("orders", oid);
    if (!o || o.deleted || o.status !== "SEARCHING") continue;
    saveOrder({
      ...o,
      status: "PICKED_UP",
      courierId: user.id,
      courierName: user.name,
      // Тариф выбрал отправитель — не перезаписываем транспортом курьера.
      courierStartLat: startLat,
      courierStartLng: startLng,
      courierLat: startLat,
      courierLng: startLng,
      takenAt: now,
      updatedAt: now,
    });
    notify(o.senderId, "notif_courier_found");
    addHistory(o.id, "history_courier_assigned", user);
    addHistory(o.id, "history_order_picked_up", user);
  }
  cloud.put("multi_orders", multi.id, asRecord({ ...multi, status: "IN_PROGRESS", courierId: user.id, courierName: user.name }));
  notifyAdmin("ORDER_TAKEN", "admin_notif_order_taken", `${multi.number} — ${user.name}`, multi.orderIds[0] ?? "");
  return null;
}

/** Flips the multi-order to COMPLETED when all of its sub-orders are done (as on Android). */
export function refreshMultiStatus(order: Order): void {
  const multiId = order.multiOrderId;
  if (!multiId) return;
  const subs = cloud.list<Order>("orders").filter((o) => o.multiOrderId === multiId && !o.deleted);
  if (subs.length === 0) return;
  if (!subs.every((o) => o.status === "COMPLETED" || o.status === "CANCELLED")) return;
  const multi = cloud.get<MultiOrder>("multi_orders", multiId);
  if (multi && multi.status !== "COMPLETED") cloud.put("multi_orders", multi.id, asRecord({ ...multi, status: "COMPLETED" }));
}

// ---------------- Chats ----------------

export function sendOrderChat(user: User, orderId: string, text: string): void {
  const t = text.trim();
  if (!t) return;
  const m: OrderChatMessage = {
    id: uid(),
    orderId,
    fromUserId: user.id,
    fromRole: user.role,
    text: t,
    timestamp: Date.now(),
  };
  cloud.put("order_chat", m.id, asRecord(m));
}

export function sendSupport(user: User, text: string): void {
  const t = text.trim();
  if (!t) return;
  const m: ChatMessage = { id: uid(), threadId: user.id, fromAdmin: false, text: t, timestamp: Date.now(), readByAdmin: false };
  cloud.put("messages", m.id, asRecord(m));
  const courier = user.role === "COURIER";
  notifyAdmin(
    courier ? "SUPPORT_COURIER" : "SUPPORT_SENDER",
    courier ? "admin_notif_msg_courier" : "admin_notif_msg_sender",
    `${user.name}: ${t}`,
    user.id,
  );
}

// ---------------- Courier ----------------

export function courierTariff(user: User): Tariff {
  if (user.transportType === "AUTO") return "AUTO";
  if (user.transportType === "MOTO") return "MOTO";
  return "WALK";
}

export function isBlocked(user: User): boolean {
  return Boolean(user.isBlocked) && (user.blockedUntil ?? 0) > Date.now();
}

/** Reason the courier cannot take orders right now, or null when they can. */
export function takeBlocker(user: User): string | null {
  if (user.verification !== "APPROVED") return "Аккаунт ещё не одобрен администратором";
  if (isBlocked(user)) return "Аккаунт временно заблокирован";
  if ((user.balance ?? 0) - (user.debt ?? 0) <= -MAX_DEBT) return "Пополните баланс — долг превышает лимит";
  const s = orderSettings();
  const t = courierTariff(user);
  if (t === "MOTO" && !s.motoEnabled) return "Заказы на мото сейчас отключены";
  if (t === "AUTO" && !s.autoEnabled) return "Заказы на авто сейчас отключены";
  return null;
}

/** Takes a searching order. Re-syncs first so two couriers can't grab the same order. */
export async function takeOrder(user: User, orderId: string): Promise<string | null> {
  const blocker = takeBlocker(user);
  if (blocker) return blocker;
  await cloud.syncNow();
  const order = cloud.get<Order>("orders", orderId);
  if (!order || order.deleted) return "Заказ не найден";
  if (order.status !== "SEARCHING") return "Этот заказ уже взял другой курьер";
  const now = Date.now();
  const startLat = DUSHANBE_LAT + (Math.random() - 0.5) * 0.02;
  const startLng = DUSHANBE_LNG + (Math.random() - 0.5) * 0.02;
  saveOrder({
    ...order,
    status: "FOUND",
    courierId: user.id,
    courierName: user.name,
    courierStartLat: startLat,
    courierStartLng: startLng,
    courierLat: startLat,
    courierLng: startLng,
    takenAt: now,
    updatedAt: now,
  });
  notify(order.senderId, "notif_courier_found");
  addHistory(order.id, "history_courier_assigned", user);
  notifyAdmin("ORDER_TAKEN", "admin_notif_order_taken", `${order.number} — ${user.name}`, order.id);
  return null;
}

export const NEXT_STAGE_LABEL: Partial<Record<Order["status"], string>> = {
  FOUND: "Иду за посылкой",
  GOING: "Посылка у меня — в путь",
  PICKED_UP: "Я на месте",
  IN_TRANSIT: "Завершить заказ",
};

/** FOUND → GOING → IN_TRANSIT → COMPLETED (multi sub-orders: PICKED_UP → IN_TRANSIT). */
export function advanceStage(user: User, order: Order): boolean {
  if (order.courierId !== user.id) return false;
  const next =
    order.status === "FOUND"
      ? "GOING"
      : order.status === "GOING" || order.status === "PICKED_UP"
        ? "IN_TRANSIT"
        : order.status === "IN_TRANSIT"
          ? "COMPLETED"
          : null;
  if (!next) return false;
  const now = Date.now();
  if (next === "GOING") {
    notify(order.senderId, "notif_courier_heading");
    addHistory(order.id, "history_courier_going", user);
  } else if (next === "IN_TRANSIT") {
    if (order.status === "PICKED_UP") {
      notify(order.senderId, "notif_courier_at_location");
      addHistory(order.id, "history_courier_at_location", user);
    } else {
      notify(order.senderId, "notif_picked_up");
      addHistory(order.id, "history_order_picked_up", user);
    }
  } else {
    notify(order.senderId, "notif_completed");
    addHistory(order.id, "history_order_delivered", user);
    notifyAdmin("ORDER_DELIVERED", "admin_notif_order_delivered", `${order.number} — ${user.name}`, order.id);
    const commission = orderSettings().commission;
    const fresh = cloud.get<User>("users", user.id) ?? user;
    saveUser({ ...fresh, balance: (fresh.balance ?? 0) - commission });
    const tx: Transaction = {
      id: uid(),
      courierId: user.id,
      type: "COMMISSION",
      amount: commission,
      description: `Списание за заказ ${order.number}`,
      timestamp: now,
    };
    cloud.put("transactions", tx.id, asRecord(tx));
  }
  const target =
    next === "GOING" ? [order.fromLat, order.fromLng] : [order.toLat, order.toLng];
  saveOrder({
    ...order,
    status: next,
    courierProgress: next === "COMPLETED" ? 1 : 0.5,
    courierLat: target[0],
    courierLng: target[1],
    completedAt: next === "COMPLETED" ? now : order.completedAt ?? null,
    updatedAt: now,
  });
  refreshMultiStatus({ ...order, status: next, completedAt: next === "COMPLETED" ? now : order.completedAt ?? null });
  return true;
}

/** Courier drops a taken order. 2+ cancellations in one day auto-block for 24h (as on Android). */
export function courierCancelOrder(user: User, order: Order): void {
  const now = Date.now();
  saveOrder({
    ...order,
    status: "CANCELLED",
    cancelReason: "OTHER",
    cancelReasonText: "Курьер отменил заказ",
    courierCancelledAt: now,
    updatedAt: now,
  });
  addHistory(order.id, "history_courier_cancelled", user);
  refreshMultiStatus({ ...order, status: "CANCELLED" });
  notify(order.senderId, "notif_order_cancelled");
  notifyAdmin("ORDER_CANCELLED", "admin_notif_order_cancelled", `${order.number} — ${user.name}`, order.id);
  const dayStart = new Date();
  dayStart.setHours(0, 0, 0, 0);
  const today = cloud
    .list<Order>("orders")
    .filter((o) => o.courierId === user.id && (o.courierCancelledAt ?? 0) >= dayStart.getTime()).length;
  if (today >= 2) {
    const fresh = cloud.get<User>("users", user.id) ?? user;
    saveUser({
      ...fresh,
      isBlocked: true,
      blockedUntil: now + 24 * 60 * 60 * 1000,
      blockReason: "Автоблокировка: 2 отмены заказов за день",
      blockedAt: now,
      online: false,
    });
  }
}

export const MIN_TOPUP = 5;

export function requestTopUp(user: User, amount: number, proofUrl: string | null): void {
  const t: TopUp = {
    id: uid(),
    courierId: user.id,
    courierName: user.name,
    amount,
    proofUrl,
    approved: false,
    status: "PENDING",
    approvedAmount: 0,
    rejectionReason: null,
    timestamp: Date.now(),
    reviewedAt: null,
    reviewedBy: null,
  };
  cloud.put("topups", t.id, asRecord(t));
  notifyAdmin("PAYMENT", "admin_notif_payment_title", `${user.name}: ${amount} сомони`, t.id);
}
