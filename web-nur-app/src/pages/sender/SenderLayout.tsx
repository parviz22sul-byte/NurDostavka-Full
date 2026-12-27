import { useEffect } from "react";
import { Navigate, Outlet, useLocation, useOutletContext } from "react-router-dom";
import { Home, List, Loader2, UserRound } from "lucide-react";
import { AppFrame, TabBar } from "@/components/app/Shell";
import { Maintenance } from "@/components/app/Maintenance";
import { setSession, useSession } from "@/lib/session";
import { useAppStatus, useCloudStatus, useSupportMessages, useUser } from "@/lib/useCloud";
import type { User } from "@/lib/types";

export interface SenderCtx {
  user: User;
}

export const useSender = (): SenderCtx => useOutletContext<SenderCtx>();

export default function SenderLayout() {
  const session = useSession("sender");
  const user = useUser(session?.userId);
  const { loaded } = useCloudStatus();
  const status = useAppStatus();
  const messages = useSupportMessages();
  const { pathname } = useLocation();

  // Account removed by admin (or tombstoned) → sign out on this device too.
  useEffect(() => {
    if (session && loaded && !user) setSession("sender", null);
  }, [session, loaded, user]);

  if (!session) return <Navigate to="/sender/login" replace />;
  if (!user) {
    return (
      <AppFrame>
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-gold-deep" />
        </div>
      </AppFrame>
    );
  }
  if (status.senderMaintenance) return <Maintenance message={status.senderMessage} />;

  const lastAdminTs = Math.max(0, ...messages.filter((m) => m.threadId === user.id && m.fromAdmin).map((m) => m.timestamp));
  const seen = Number(localStorage.getItem(`nur.supportSeen.${user.id}`) ?? 0);
  const unread = lastAdminTs > seen ? 1 : 0;
  const showTabs =
    !pathname.startsWith("/sender/order/") &&
    !pathname.startsWith("/sender/multi/") &&
    pathname !== "/sender/new" &&
    pathname !== "/sender/new-multi";

  return (
    <AppFrame>
      <Outlet context={{ user } satisfies SenderCtx} />
      {showTabs ? (
        <TabBar
          items={[
            { to: "/sender", label: "Главная", icon: Home, end: true },
            { to: "/sender/history", label: "Заказы", icon: List },
            { to: "/sender/profile", label: "Профиль", icon: UserRound, badge: unread },
          ]}
        />
      ) : null}
    </AppFrame>
  );
}
