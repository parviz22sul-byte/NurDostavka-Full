/**
 * Data models mirrored 1:1 from the Android apps (Kotlin `Models.kt`).
 * Every record lives in the shared Supabase `records` table, so field names
 * and enum values must stay identical — the phone apps decode what we write.
 */

export type Role = "SENDER" | "COURIER" | "ADMIN";
export type Language = "RU" | "TJ" | "UZ";
export type Tariff = "WALK" | "MOTO" | "AUTO";
export type TransportType = "WALK" | "MOTO" | "AUTO";
export type OrderStatus =
  | "SEARCHING"
  | "FOUND"
  | "GOING"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "COMPLETED"
  | "CANCELLED";
export type VerificationStatus = "NOT_STARTED" | "PENDING" | "APPROVED" | "REJECTED";
export type PaymentStatus = "PENDING" | "APPROVED" | "REJECTED";
export type TransactionType = "TOPUP" | "COMMISSION" | "REJECTED";
export type AdminNotificationType =
  | "SUPPORT_COURIER"
  | "SUPPORT_SENDER"
  | "PAYMENT"
  | "VERIFICATION"
  | "ORDER_CREATED"
  | "ORDER_TAKEN"
  | "ORDER_CANCELLED"
  | "ORDER_DELIVERED"
  | "DELETE_REQUEST";

export interface User {
  id: string;
  role: Role;
  name: string;
  phone: string;
  passcode: string;
  language?: Language;
  whatsapp?: string | null;
  telegram?: string | null;
  verification?: VerificationStatus;
  online?: boolean;
  lastActiveAt?: number;
  balance?: number;
  debt?: number;
  rating?: number;
  transportType?: TransportType | null;
  workPhone?: string | null;
  isBlocked?: boolean;
  blockedUntil?: number;
  blockReason?: string | null;
  blockedAt?: number;
  courierCode?: string | null;
  offerAcceptedAt?: number | null;
  offerAcceptedVersion?: string | null;
  deletionRequestedAt?: number | null;
  deleted?: boolean;
  [key: string]: unknown;
}

export interface Order {
  id: string;
  number: string;
  senderId: string;
  senderName: string;
  senderPhone: string;
  recipientPhone: string;
  recipientName: string;
  fromAddress: string;
  toAddress: string;
  description: string;
  weight: string;
  tariff: Tariff;
  price?: number | null;
  note: string;
  photoUrl?: string | null;
  status: OrderStatus;
  courierId?: string | null;
  courierName?: string | null;
  createdAt: number;
  updatedAt: number;
  takenAt?: number | null;
  cancelReason?: "ADDRESS" | "OTHER" | null;
  cancelReasonText: string;
  deleted: boolean;
  paymentMethod: "CASH" | "CARD";
  courierProgress: number;
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
  courierLat: number;
  courierLng: number;
  courierStartLat: number;
  courierStartLng: number;
  completedAt?: number | null;
  courierCancelledAt?: number | null;
  multiOrderId?: string | null;
  [key: string]: unknown;
}

export interface MultiOrder {
  id: string;
  number: string;
  senderId: string;
  senderName: string;
  senderPhone: string;
  fromAddress: string;
  fromLat: number;
  fromLng: number;
  orderIds: string[];
  pricePerOrder: number;
  courierId?: string | null;
  courierName?: string | null;
  status: MultiOrderStatus;
  createdAt: number;
  [key: string]: unknown;
}

export type MultiOrderStatus = "SEARCHING" | "IN_PROGRESS" | "COMPLETED";

export interface OrderHistoryEntry {
  id: string;
  orderId: string;
  timestamp: number;
  actionKey: string;
  details: string;
  actorName: string;
  actorRole: Role;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  fromAdmin: boolean;
  text: string;
  timestamp: number;
  readByAdmin: boolean;
}

export interface OrderChatMessage {
  id: string;
  orderId: string;
  fromUserId: string;
  fromRole: Role;
  text: string;
  timestamp: number;
}

export interface TopUp {
  id: string;
  courierId: string;
  courierName: string;
  amount: number;
  proofUrl: string | null;
  approved: boolean;
  status: PaymentStatus;
  approvedAmount: number;
  rejectionReason?: string | null;
  timestamp: number;
  reviewedAt?: number | null;
  reviewedBy?: string | null;
}

export interface Transaction {
  id: string;
  courierId: string;
  type: TransactionType;
  amount: number;
  description: string;
  timestamp: number;
}

export interface AppNotification {
  id: string;
  userId: string;
  titleKey: string;
  timestamp: number;
  read: boolean;
}

export interface AdminNotification {
  id: string;
  type: AdminNotificationType;
  titleKey: string;
  body: string;
  targetId: string;
  timestamp: number;
  read: boolean;
}

export interface OrderSettings {
  walkPrice: number;
  motoPrice: number;
  autoPrice: number;
  multiPrice: number;
  multiWalkPrice: number;
  multiMotoPrice: number;
  multiAutoPrice: number;
  commission: number;
  motoEnabled: boolean;
  autoEnabled: boolean;
}

export interface AppStatus {
  senderMaintenance: boolean;
  senderMessage: number;
  courierMaintenance: boolean;
  courierMessage: number;
}

export interface PaymentSettings {
  cardNumber: string;
  bankName: string;
}

export interface SocialLinks {
  senderInstagram: string;
  senderTelegram: string;
  senderWhatsapp: string;
  courierInstagram: string;
  courierTelegram: string;
  courierWhatsapp: string;
}

export interface PulledRecord {
  collection: string;
  recordId: string;
  clientUpdatedAt: number;
  data: Record<string, unknown>;
}

export interface SyncResponse {
  version: number;
  serverVersion: number;
  records: PulledRecord[];
}

export const DUSHANBE_LAT = 38.5357;
export const DUSHANBE_LNG = 68.7791;
/** Same debt limit as the Android courier app: below it a courier cannot take orders. */
export const MAX_DEBT = 5;

export const DEFAULT_ORDER_SETTINGS: OrderSettings = {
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

export const DEFAULT_APP_STATUS: AppStatus = {
  senderMaintenance: false,
  senderMessage: 1,
  courierMaintenance: false,
  courierMessage: 1,
};

export const DEFAULT_PAYMENT_SETTINGS: PaymentSettings = {
  cardNumber: "",
  bankName: "«Нур Доставка»",
};

export const DEFAULT_SOCIAL_LINKS: SocialLinks = {
  senderInstagram: "",
  senderTelegram: "",
  senderWhatsapp: "",
  courierInstagram: "",
  courierTelegram: "",
  courierWhatsapp: "",
};
