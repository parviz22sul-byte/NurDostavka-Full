import { useMemo } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { Bell, Bike, FileText, LayoutDashboard, LogOut, MessagesSquare, Package, Settings, Users, Wallet, WifiOff, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAdmin, useThreads } from "@/lib/AdminStore";
import { Logo } from "./Logo";

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  badge?: number;
  mobile?: boolean;
}

export function AdminLayout() {
  const { session, logout, couriers, topUps, adminNotifications, online, orders, pendingApplications } = useAdmin();
  const threads = useThreads();
  const location = useLocation();

  const items: NavItem[] = useMemo(() => {
    const unreadChats = threads.reduce((s, t) => s + t.unread, 0);
    const pendingVer = couriers.filter((c) => c.verification === "PENDING").length;
    const pendingPay = topUps.filter((t) => t.status === "PENDING").length;
    const searching = orders.filter((o) => !o.deleted && o.status === "SEARCHING").length;
    const unreadNotif = adminNotifications.filter((n) => !n.read).length;
    return [
      { to: "/", label: "Главная", icon: LayoutDashboard, mobile: true },
      { to: "/orders", label: "Заказы", icon: Package, badge: searching, mobile: true },
      { to: "/couriers", label: "Курьеры", icon: Bike, badge: pendingVer, mobile: true },
      { to: "/applications", label: "Заявки", icon: FileText, badge: pendingApplications.length, mobile: true },
      { to: "/senders", label: "Отправители", icon: Users },
      { to: "/money", label: "Деньги", icon: Wallet, badge: pendingPay, mobile: true },
      { to: "/support", label: "Поддержка", icon: MessagesSquare, badge: unreadChats, mobile: true },
      { to: "/notifications", label: "Уведомления", icon: Bell, badge: unreadNotif },
      { to: "/settings", label: "Настройки", icon: Settings },
    ];
  }, [threads, couriers, topUps, orders, adminNotifications]);

  const unreadNotif = adminNotifications.filter((n) => !n.read).length;
  const current = items.find((i) => (i.to === "/" ? location.pathname === "/" : location.pathname.startsWith(i.to)));

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="navy-grain fixed inset-y-0 left-0 z-30 hidden w-64 flex-col text-sidebar-foreground lg:flex">
        <div className="px-6 pb-6 pt-7">
          <Logo />
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {items.map((i) => (
            <NavLink
              key={i.to}
              to={i.to}
              end={i.to === "/"}
              className={({ isActive }) =>
                cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] font-medium transition-colors",
                  isActive ? "bg-white/10 text-white" : "hover:bg-white/5 hover:text-white",
                )
              }
            >
              {({ isActive }) => (
                <>
                  <i.icon className={cn("h-[18px] w-[18px]", isActive ? "text-gold" : "opacity-70")} />
                  <span className="flex-1">{i.label}</span>
                  {!!i.badge && (
                    <span className="num rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-navy">{i.badge}</span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="m-3 rounded-2xl bg-white/5 p-4">
          <p className="text-xs uppercase tracking-wider text-white/40">Вы вошли как</p>
          <p className="mt-1 font-semibold text-white">{session?.name || "Администратор"}</p>
          <button
            type="button"
            onClick={logout}
            className="mt-3 flex items-center gap-2 text-sm text-white/60 transition-colors hover:text-gold"
          >
            <LogOut className="h-4 w-4" /> Выйти
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="navy-grain sticky top-0 z-30 flex items-center justify-between px-4 pb-3 pt-[max(env(safe-area-inset-top),12px)] lg:hidden">
        <Logo compact />
        <div className="flex items-center gap-1">
          <NavLink
            to="/notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-white/80 active:bg-white/10"
            aria-label="Уведомления"
          >
            <Bell className="h-5 w-5" />
            {unreadNotif > 0 && (
              <span className="num absolute right-1 top-1 min-w-[18px] rounded-full bg-gold px-1 text-center text-[10px] font-bold leading-[18px] text-navy">
                {unreadNotif}
              </span>
            )}
          </NavLink>
          <NavLink
            to="/settings"
            className="flex h-10 w-10 items-center justify-center rounded-full text-white/80 active:bg-white/10"
            aria-label="Настройки"
          >
            <Settings className="h-5 w-5" />
          </NavLink>
        </div>
      </header>

      {!online && (
        <div className="sticky top-0 z-20 flex items-center justify-center gap-2 bg-warning px-4 py-1.5 text-sm font-medium text-white lg:ml-64">
          <WifiOff className="h-4 w-4" /> Нет связи — данные обновятся автоматически
        </div>
      )}

      <main className="px-4 pb-28 pt-5 md:px-8 lg:ml-64 lg:pb-10 lg:pt-8">
        <div className="mx-auto max-w-6xl" key={current?.to}>
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom tabs */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <div className="grid grid-cols-5">
          {items
            .filter((i) => i.mobile)
            .map((i) => (
              <NavLink
                key={i.to}
                to={i.to}
                end={i.to === "/"}
                className={({ isActive }) =>
                  cn(
                    "relative flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition-colors active:scale-95",
                    isActive ? "text-navy" : "text-muted-foreground",
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        "flex h-7 w-12 items-center justify-center rounded-full transition-colors",
                        isActive && "bg-gold-soft",
                      )}
                    >
                      <i.icon className={cn("h-5 w-5", isActive && "text-[hsl(36_80%_32%)]")} />
                    </span>
                    {i.label}
                    {!!i.badge && (
                      <span className="num absolute left-1/2 top-1 ml-2 min-w-[17px] rounded-full bg-destructive px-1 text-center text-[10px] font-bold leading-[17px] text-white">
                        {i.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
        </div>
      </nav>
    </div>
  );
}
