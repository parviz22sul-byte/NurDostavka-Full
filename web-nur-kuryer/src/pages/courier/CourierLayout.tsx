import { useEffect, useMemo } from "react";
import { Navigate, Outlet, useLocation, useOutletContext } from "react-router-dom";
import { Home, List, Loader2, UserRound } from "lucide-react";
import { AppFrame, TabBar } from "@/components/app/Shell";
import { Maintenance } from "@/components/app/Maintenance";
import { setSession, useSession } from "@/lib/session";
import { useAppStatus, useCloudStatus, useOrders, useUser } from "@/lib/useCloud";
import { isActive } from "@/lib/format";
import type { User } from "@/lib/types";

export interface CourierCtx {
  user: User;
}

export const useCourier = (): CourierCtx => useOutletContext<CourierCtx>();

export default function CourierLayout() {
  const session = useSession("courier");
  const user = useUser(session?.userId);
  const { loaded } = useCloudStatus();
  const status = useAppStatus();
  const orders = useOrders();
  const { pathname } = useLocation();

  useEffect(() => {
    // Account deleted, or no longer a courier → sign out on this device.
    if (session && loaded && (!user || user.role !== "COURIER")) setSession("courier", null);
  }, [session, loaded, user]);

  const counts = useMemo(() => {
    if (!user) return { available: 0, mine: 0 };
    return {
      available: orders.filter((o) => o.status === "SEARCHING" && !o.multiOrderId).length,
      mine: orders.filter((o) => o.courierId === user.id && isActive(o)).length,
    };
  }, [orders, user]);

  if (!session) return <Navigate to="/courier/login" replace />;
  if (!user) {
    return (
      <AppFrame>
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-gold-deep" />
        </div>
      </AppFrame>
    );
  }
  if (status.courierMaintenance) return <Maintenance message={status.courierMessage} />;

  const showTabs = !pathname.startsWith("/courier/order/") && !pathname.startsWith("/courier/multi/");

  return (
    <AppFrame>
      <Outlet context={{ user } satisfies CourierCtx} />
      {showTabs ? (
        <TabBar
          items={[
            { to: "/courier", label: "Главная", icon: Home, end: true },
            { to: "/courier/orders", label: "Заказы", icon: List, badge: counts.available },
            { to: "/courier/profile", label: "Профиль", icon: UserRound },
          ]}
        />
      ) : null}
    </AppFrame>
  );
}
