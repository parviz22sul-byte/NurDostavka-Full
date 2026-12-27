import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { api, errorText, UnauthorizedError } from "./api";
import type { AdminNotification, AppStatus, ChatMessage, CourierApplication, MultiOrder, Order, OrderHistoryEntry, OrderSettings, PaymentSettings, RecoveryTicket, SocialLinks, TopUp, Transaction, User } from "./types";

const SESSION_KEY = "nur-admin-session";
const POLL_MS = 5000;

interface Session {
  token: string;
  name: string;
}

type Store = Map<string, Map<string, Record<string, unknown>>>;

function loadSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

function list<T>(store: Store, collection: string): T[] {
  const m = store.get(collection);
  if (!m) return [];
  const out: T[] = [];
  m.forEach((v) => {
    if (v && typeof v === "object" && Object.keys(v).length > 0) out.push(v as T);
  });
  return out;
}

const DEFAULT_SOCIAL: SocialLinks = {
  senderInstagram: "",
  senderTelegram: "",
  senderWhatsapp: "",
  courierInstagram: "",
  courierTelegram: "",
  courierWhatsapp: "",
};
const DEFAULT_PAYMENT: PaymentSettings = { cardNumber: "8600 1234 5678 9012", bankName: "«Нур Доставка»" };
const DEFAULT_ORDER_SETTINGS: OrderSettings = {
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
const DEFAULT_APP_STATUS: AppStatus = {
  senderMaintenance: false,
  senderMessage: 1,
  courierMaintenance: false,
  courierMessage: 1,
};

function useAdminState() {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [store, setStore] = useState<Store>(new Map());
  const [loaded, setLoaded] = useState<boolean>(false);
  const [online, setOnline] = useState<boolean>(true);
  const [lastSync, setLastSync] = useState<number>(0);
  const versionRef = useRef<number>(0);
  const pullingRef = useRef<boolean>(false);

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY);
    versionRef.current = 0;
    setStore(new Map());
    setLoaded(false);
    setSession(null);
  }, []);

  const login = useCallback((token: string, name: string) => {
    const s: Session = { token, name };
    localStorage.setItem(SESSION_KEY, JSON.stringify(s));
    versionRef.current = 0;
    setStore(new Map());
    setLoaded(false);
    setSession(s);
  }, []);

  const pull = useCallback(async () => {
    if (!session || pullingRef.current) return;
    pullingRef.current = true;
    try {
      const res = await api.pull(session.token, versionRef.current);
      if (res.error) throw new Error(res.error);
      if (res.records.length > 0) {
        setStore((prev) => {
          const next: Store = new Map(prev);
          for (const r of res.records) {
            const col = new Map(next.get(r.collection) ?? []);
            const data = (r.data ?? {}) as Record<string, unknown>;
            if (data.deleted === true && Object.keys(data).length === 1) col.delete(r.record_id);
            else col.set(r.record_id, data);
            next.set(r.collection, col);
          }
          return next;
        });
      }
      versionRef.current = res.version;
      setLoaded(true);
      setOnline(true);
      setLastSync(Date.now());
    } catch (e) {
      if (e instanceof UnauthorizedError) {
        toast.error("Сессия истекла, войдите снова");
        logout();
      } else {
        setOnline(false);
      }
    } finally {
      pullingRef.current = false;
    }
  }, [session, logout]);

  useEffect(() => {
    if (!session) return;
    void pull();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void pull();
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [session, pull]);

  /** Runs an admin operation on the server and refreshes data right after. */
  const run = useCallback(
    async (op: string, params: Record<string, unknown>, success?: string): Promise<boolean> => {
      if (!session) return false;
      try {
        const res = await api.op(session.token, op, params);
        if (!res.ok) {
          toast.error(errorText(res.error));
          return false;
        }
        if (success) toast.success(success);
        await pull();
        return true;
      } catch (e) {
        if (e instanceof UnauthorizedError) logout();
        else toast.error(errorText("network"));
        return false;
      }
    },
    [session, pull, logout],
  );

  const data = useMemo(() => {
    const users = list<User>(store, "users").filter((u) => u.id && u.role);
    const orders = list<Order>(store, "orders")
      .filter((o) => o.id)
      .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
    const multiOrders = list<MultiOrder>(store, "multi_orders").sort((a, b) => b.createdAt - a.createdAt);
    const messages = list<ChatMessage>(store, "messages").sort((a, b) => a.timestamp - b.timestamp);
    const topUps = list<TopUp>(store, "topups").sort((a, b) => b.timestamp - a.timestamp);
    const transactions = list<Transaction>(store, "transactions").sort((a, b) => b.timestamp - a.timestamp);
    const history = list<OrderHistoryEntry>(store, "order_history").sort((a, b) => a.timestamp - b.timestamp);
    const adminNotifications = list<AdminNotification>(store, "admin_notifications")
      .filter((n) => n.id && n.type)
      .sort((a, b) => b.timestamp - a.timestamp);
    const social = { ...DEFAULT_SOCIAL, ...((store.get("social_links")?.get("main") ?? {}) as Partial<SocialLinks>) };
    const payment = {
      ...DEFAULT_PAYMENT,
      ...((store.get("payment_settings")?.get("main") ?? {}) as Partial<PaymentSettings>),
    };
    const orderSettings = {
      ...DEFAULT_ORDER_SETTINGS,
      ...((store.get("order_settings")?.get("main") ?? {}) as Partial<OrderSettings>),
    };
    const appStatus = {
      ...DEFAULT_APP_STATUS,
      ...((store.get("app_status")?.get("main") ?? {}) as Partial<AppStatus>),
    };
    const applications = list<CourierApplication>(store, "courier_applications")
      .filter((a) => a.id)
      .sort((a, b) => b.createdAt - a.createdAt);
    const recovery = list<RecoveryTicket>(store, "recovery")
      .filter((t) => t.id)
      .sort((a, b) => (b.lastMessageAt ?? b.createdAt ?? 0) - (a.lastMessageAt ?? a.createdAt ?? 0));
    const usersById = new Map(users.map((u) => [u.id, u]));
    return {
      users,
      usersById,
      couriers: users.filter((u) => u.role === "COURIER"),
      senders: users.filter((u) => u.role === "SENDER"),
      applications,
      pendingApplications: applications.filter((a) => a.status === "PENDING"),
      recovery,
      orders,
      multiOrders,
      messages,
      topUps,
      transactions,
      history,
      adminNotifications,
      social,
      payment,
      orderSettings,
      appStatus,
    };
  }, [store]);

  return { session, login, logout, loaded, online, lastSync, refresh: pull, run, ...data };
}

type AdminCtx = ReturnType<typeof useAdminState>;
const Ctx = createContext<AdminCtx | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const value = useAdminState();
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Access the admin data store (session, live cloud records, operations). */
export function useAdmin(): AdminCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdmin must be used inside AdminProvider");
  return v;
}

/** Support threads grouped by user, newest activity first. */
export function useThreads() {
  const { messages, usersById } = useAdmin();
  return useMemo(() => {
    const map = new Map<string, ChatMessage[]>();
    for (const m of messages) {
      // Cloud records may be malformed (missing threadId) — skip instead of crashing.
      if (typeof m.threadId !== "string") continue;
      const arr = map.get(m.threadId) ?? [];
      arr.push(m);
      map.set(m.threadId, arr);
    }
    return Array.from(map.entries())
      .map(([threadId, msgs]) => {
        // Password-recovery chats exist before login — synthesize a pseudo user.
        const recoveryUser: User | undefined = threadId.startsWith("recovery-")
          ? {
              id: threadId,
              role: "COURIER",
              name: "Восстановление пароля",
              phone: `+992${threadId.slice("recovery-".length)}`,
            }
          : undefined;
        return {
          threadId,
          user: usersById.get(threadId) ?? recoveryUser,
          isRecovery: threadId.startsWith("recovery-"),
          messages: msgs,
          last: msgs[msgs.length - 1],
          unread: msgs.filter((m) => !m.fromAdmin && !m.readByAdmin).length,
        };
      })
      .filter((t): t is typeof t & { last: ChatMessage } => t.last != null)
      .sort((a, b) => b.last.timestamp - a.last.timestamp);
  }, [messages, usersById]);
}
