/** Shapes of the cloud records — mirror the Android app's Kotlin models (Models.kt). */

export type Role = "SENDER" | "COURIER" | "ADMIN";
export type OrderStatus =
  | "SEARCHING"
  | "FOUND"
  | "GOING"
  | "PICKED_UP"
  | "IN_TRANSIT"
  | "DELIVERED"
  | "COMPLETED"
  | "CANCELLED";
export type Verification = "NOT_STARTED" | "PENDING" | "APPROVED" | "REJECTED";
export type PaymentStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface User {
  id: string;
  role: Role;
  name: string;
  phone: string;
  language?: string;
  age?: number | null;
  address?: string | null;
  whatsapp?: string | null;
  telegram?: string | null;
  verification?: Verification;
  online?: boolean;
  lastActiveAt?: number;
  balance?: number;
  debt?: number;
  rating?: number;
  transportType?: "WALK" | "BIKE" | "MOTO" | "AUTO" | null;
  verificationSubmittedAt?: number | null;
  verificationRejectionReason?: string | null;
  workPhone?: string | null;
  isBlocked?: boolean;
  blockedUntil?: number;
  blockReason?: string | null;
  blockedAt?: number;
  offerAcceptedAt?: number | null;
  deletionRequestedAt?: number | null;
  // courier account v2 (registered via Telegram bot)
  courierCode?: string | null;
  tgUserId?: number | null;
  // paths in the private courier-docs bucket (photos come via signed URLs)
  docPassportFront?: string | null;
  docPassportBack?: string | null;
  docSelfie?: string | null;
  docTransport?: string[] | null;
  // legacy in-app verification uploads (old accounts)
  passportFrontUrl?: string | null;
  passportBackUrl?: string | null;
  selfieWithPassportUrl?: string | null;
  deleted?: boolean;
}

/** Courier registration application collected by the Telegram bot. */
export interface CourierApplication {
  id: string;
  tgId: number;
  tgUsername?: string;
  lang?: string;
  phone: string;
  whatsapp?: string;
  name: string;
  transport?: "WALK" | "BIKE" | "MOTO" | "AUTO";
  photos?: {
    transport?: string[];
    passportFront?: string;
    passportBack?: string;
    selfie?: string;
  };
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: number;
  reviewedAt?: number;
  reviewedBy?: string;
  rejectReason?: string;
  userId?: string;
  courierCode?: string;
}

export interface Order {
  id: string;
  number: string;
  senderId: string;
  senderName: string;
  senderPhone: string;
  recipientPhone?: string;
  recipientName?: string;
  fromAddress: string;
  toAddress: string;
  description?: string;
  weight?: string;
  tariff: "WALK" | "MOTO" | "AUTO";
  /** Admin-set price override (any amount). When set, it replaces the tariff price. */
  price?: number | null;
  note?: string;
  status: OrderStatus;
  courierId?: string | null;
  courierName?: string | null;
  createdAt: number;
  updatedAt?: number;
  takenAt?: number | null;
  completedAt?: number | null;
  cancelReason?: string | null;
  cancelReasonText?: string;
  deleted?: boolean;
  paymentMethod?: "CASH" | "CARD";
  multiOrderId?: string | null;
}

export interface MultiOrder {
  id: string;
  number: string;
  senderId: string;
  senderName: string;
  senderPhone: string;
  fromAddress: string;
  orderIds: string[];
  pricePerOrder?: number;
  courierId?: string | null;
  courierName?: string | null;
  status: "SEARCHING" | "IN_PROGRESS" | "COMPLETED";
  createdAt: number;
}

export interface OrderHistoryEntry {
  id: string;
  orderId: string;
  timestamp: number;
  actionKey: string;
  details?: string;
  actorName?: string;
  actorRole?: Role;
}

export interface ChatMessage {
  id: string;
  threadId: string;
  fromAdmin: boolean;
  text: string;
  timestamp: number;
  readByAdmin?: boolean;
  /** Recovery chats: one-time password from admin; hidden after the courier logs in. */
  secret?: boolean;
  consumed?: boolean;
}

/** Password-recovery ticket opened from the courier app's pre-login chat. */
export interface RecoveryTicket {
  id: string; // "recovery-<phone9>"
  phone: string;
  status: "NEW" | "OPEN" | "RESOLVED";
  createdAt: number;
  lastMessageAt?: number;
  lastAdminAt?: number;
}

export interface TopUp {
  id: string;
  courierId: string;
  courierName: string;
  amount: number;
  proofUrl?: string | null;
  status: PaymentStatus;
  approvedAmount?: number;
  rejectionReason?: string | null;
  timestamp: number;
  reviewedAt?: number | null;
  reviewedBy?: string | null;
}

export interface Transaction {
  id: string;
  courierId: string;
  type: "TOPUP" | "COMMISSION" | "REJECTED";
  amount: number;
  description?: string;
  timestamp: number;
}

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

export interface AdminNotification {
  id: string;
  type: AdminNotificationType;
  titleKey: string;
  body?: string;
  targetId?: string;
  timestamp: number;
  read?: boolean;
}

export interface SocialLinks {
  senderInstagram: string;
  senderTelegram: string;
  senderWhatsapp: string;
  courierInstagram: string;
  courierTelegram: string;
  courierWhatsapp: string;
}

export interface PaymentSettings {
  cardNumber: string;
  bankName: string;
}

/** Maintenance mode for the two mobile apps, toggled in Settings.
 * While the flag is on, the app shows one of 3 preset notices instead of the UI. */
export interface AppStatus {
  senderMaintenance: boolean;
  senderMessage: number;
  courierMaintenance: boolean;
  courierMessage: number;
}

/** Delivery prices (somonis) and company commission — editable in Settings.
 * The admin can disable the moto/auto tariffs — then senders can only order walk delivery. */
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

export interface PullRecord {
  collection: string;
  record_id: string;
  client_updated_at: number;
  data: unknown;
  version: number;
}
