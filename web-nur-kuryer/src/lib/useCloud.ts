import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { cloud } from "./cloud";
import {
  DEFAULT_APP_STATUS,
  DEFAULT_ORDER_SETTINGS,
  DEFAULT_PAYMENT_SETTINGS,
  DEFAULT_SOCIAL_LINKS,
  type AppNotification,
  type AppStatus,
  type ChatMessage,
  type MultiOrder,
  type Order,
  type OrderChatMessage,
  type OrderHistoryEntry,
  type OrderSettings,
  type PaymentSettings,
  type SocialLinks,
  type TopUp,
  type Transaction,
  type User,
} from "./types";

/** Re-renders whenever the cloud mirror changes. Returns the revision counter. */
export function useCloudRevision(): number {
  return useSyncExternalStore(cloud.subscribe, cloud.getRevision, cloud.getRevision);
}

export function useCloudStatus(): { loaded: boolean; online: boolean } {
  useCloudRevision();
  return { loaded: cloud.loaded, online: cloud.online };
}

function useCollection<T>(name: string): T[] {
  const rev = useCloudRevision();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => cloud.list<T>(name), [rev, name]);
}

function useSingleton<T extends object>(name: string, fallback: T): T {
  const rev = useCloudRevision();
  return useMemo(
    () => ({ ...fallback, ...(cloud.get<Partial<T>>(name, "main") ?? {}) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rev, name],
  );
}

export const useUsers = (): User[] => useCollection<User>("users");
export const useOrdersRaw = (): Order[] => useCollection<Order>("orders");
export const useOrderHistory = (): OrderHistoryEntry[] => useCollection<OrderHistoryEntry>("order_history");
export const useSupportMessages = (): ChatMessage[] => useCollection<ChatMessage>("messages");
export const useOrderChat = (): OrderChatMessage[] => useCollection<OrderChatMessage>("order_chat");
export const useTopUps = (): TopUp[] => useCollection<TopUp>("topups");
export const useTransactions = (): Transaction[] => useCollection<Transaction>("transactions");
export const useNotifications = (): AppNotification[] => useCollection<AppNotification>("notifications");

export const useMultiOrders = (): MultiOrder[] => useCollection<MultiOrder>("multi_orders");

export const useOrderSettings = (): OrderSettings => useSingleton("order_settings", DEFAULT_ORDER_SETTINGS);
export const useAppStatus = (): AppStatus => useSingleton("app_status", DEFAULT_APP_STATUS);
export const usePaymentSettings = (): PaymentSettings => useSingleton("payment_settings", DEFAULT_PAYMENT_SETTINGS);
export const useSocialLinks = (): SocialLinks => useSingleton("social_links", DEFAULT_SOCIAL_LINKS);

/** Live orders (not soft-deleted), newest first. */
export function useOrders(): Order[] {
  const raw = useOrdersRaw();
  return useMemo(
    () => raw.filter((o) => o && o.id && !o.deleted).sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0)),
    [raw],
  );
}

export function useUser(id: string | null | undefined): User | undefined {
  const users = useUsers();
  return useMemo(() => (id ? users.find((u) => u.id === id && !u.deleted) : undefined), [users, id]);
}

/** Ticks every `ms` so relative times ("5 мин назад") stay fresh. */
export function useNow(ms = 30000): number {
  const [now, setNow] = useState<number>(Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => window.clearInterval(t);
  }, [ms]);
  return now;
}
