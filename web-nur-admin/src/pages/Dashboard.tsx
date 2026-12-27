import { useMemo } from "react";
import { Link } from "react-router-dom";
import { isToday } from "date-fns";
import { ArrowUpRight, Bike, CircleDollarSign, Clock, Package, Search, ShieldQuestion, type LucideIcon } from "lucide-react";
import { useAdmin } from "@/lib/AdminStore";
import { ACTIVE_STATUSES, DONE_STATUSES, money, orderPrice, transportEmoji, when } from "@/lib/format";
import { Avatar, Empty, StatusPill } from "@/components/admin/Bits";
import { cn } from "@/lib/utils";

export default function Dashboard() {
  const { orders, couriers, topUps, session, lastSync, orderSettings } = useAdmin();

  const stats = useMemo(() => {
    const live = orders.filter((o) => !o.deleted);
    const today = live.filter((o) => isToday(new Date(o.createdAt)));
    const todayDone = today.filter((o) => DONE_STATUSES.includes(o.status));
    return {
      todayCount: today.length,
      todayRevenue: todayDone.reduce((s, o) => s + orderPrice(o, orderSettings), 0),
      searching: live.filter((o) => o.status === "SEARCHING"),
      active: live.filter((o) => ACTIVE_STATUSES.includes(o.status)).length,
      onlineCouriers: couriers.filter((c) => c.online),
      pendingTopUps: topUps.filter((t) => t.status === "PENDING"),
      pendingVer: couriers.filter((c) => c.verification === "PENDING"),
      totalDebt: couriers.reduce((s, c) => s + Number(c.debt ?? 0), 0),
      recent: live.slice(0, 6),
    };
  }, [orders, couriers, topUps, orderSettings]);

  const hour = new Date().getHours();
  const greet = hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";

  return (
    <div className="space-y-6">
      <div className="navy-grain relative overflow-hidden rounded-3xl p-6 text-white animate-rise md:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 h-48 w-48 rounded-full border border-gold/20" />
        <div className="pointer-events-none absolute -right-2 top-6 h-24 w-24 rounded-full bg-gold/10 blur-2xl" />
        <p className="text-sm text-white/60">
          {greet}, {session?.name || "Администратор"}
        </p>
        <div className="mt-3 flex flex-wrap items-end gap-x-10 gap-y-4">
          <div>
            <p className="num font-display text-5xl font-semibold">{stats.todayCount}</p>
            <p className="mt-1 text-sm text-white/60">заказов сегодня</p>
          </div>
          <div>
            <p className="num font-display text-3xl font-semibold text-gold">{money(stats.todayRevenue)}</p>
            <p className="mt-1 text-sm text-white/60">доставлено на сумму</p>
          </div>
          <div>
            <p className="num font-display text-3xl font-semibold">{stats.active}</p>
            <p className="mt-1 text-sm text-white/60">в доставке сейчас</p>
          </div>
        </div>
        <p className="mt-5 flex items-center gap-2 text-xs text-white/40">
          <span className="live-dot h-2 w-2 rounded-full bg-success" />
          Данные в реальном времени · обновлено {lastSync ? new Date(lastSync).toLocaleTimeString("ru-RU") : "—"}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <Tile to="/orders?f=searching" icon={Search} label="Ищут курьера" value={stats.searching.length} hot={stats.searching.length > 0} delay={60} />
        <Tile to="/couriers?f=online" icon={Bike} label="Курьеров онлайн" value={stats.onlineCouriers.length} delay={120} />
        <Tile to="/money" icon={CircleDollarSign} label="Пополнения ждут" value={stats.pendingTopUps.length} hot={stats.pendingTopUps.length > 0} delay={180} />
        <Tile to="/couriers?f=pending" icon={ShieldQuestion} label="Заявки верификации" value={stats.pendingVer.length} hot={stats.pendingVer.length > 0} delay={240} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="panel lg:col-span-3 animate-rise" style={{ animationDelay: "200ms" }}>
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="text-base font-semibold text-navy">Последние заказы</h2>
            <Link to="/orders" className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-navy">
              Все <ArrowUpRight className="h-4 w-4" />
            </Link>
          </div>
          {stats.recent.length === 0 ? (
            <Empty icon={<Package className="h-6 w-6" />} title="Заказов пока нет" text="Новые заказы из приложения появятся здесь автоматически" />
          ) : (
            <ul className="divide-y">
              {stats.recent.map((o) => (
                <li key={o.id}>
                  <Link to={`/orders/${o.id}`} className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-muted/50">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="num font-semibold text-navy">№{o.number}</span>
                        <StatusPill status={o.status} />
                      </div>
                      <p className="mt-0.5 truncate text-sm text-muted-foreground">
                        {o.fromAddress} → {o.toAddress}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="num text-sm font-semibold text-navy">{money(orderPrice(o, orderSettings))}</p>
                      <p className="text-xs text-muted-foreground">{when(o.createdAt)}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel lg:col-span-2 animate-rise" style={{ animationDelay: "260ms" }}>
          <div className="flex items-center justify-between border-b px-5 py-4">
            <h2 className="text-base font-semibold text-navy">Курьеры онлайн</h2>
            <span className="text-sm text-muted-foreground">
              Долг всего: <b className="num text-navy">{money(stats.totalDebt)}</b>
            </span>
          </div>
          {stats.onlineCouriers.length === 0 ? (
            <Empty icon={<Clock className="h-6 w-6" />} title="Сейчас никого нет на линии" />
          ) : (
            <ul className="divide-y">
              {stats.onlineCouriers.slice(0, 8).map((c) => (
                <li key={c.id}>
                  <Link to={`/couriers/${c.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-muted/50">
                    <Avatar name={c.name} online size={36} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-navy">{c.name}</p>
                      <p className="num text-xs text-muted-foreground">{c.phone}</p>
                    </div>
                    <span className="text-lg">{transportEmoji(c.transportType)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function Tile({
  to,
  icon: Icon,
  label,
  value,
  hot,
  delay,
}: {
  to: string;
  icon: LucideIcon;
  label: string;
  value: number;
  hot?: boolean;
  delay: number;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "panel group relative overflow-hidden p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98] animate-rise md:p-5",
        hot && "ring-2 ring-gold/60",
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div
        className={cn(
          "mb-4 flex h-10 w-10 items-center justify-center rounded-xl",
          hot ? "bg-gold text-navy" : "bg-muted text-navy",
        )}
      >
        <Icon className="h-5 w-5" />
      </div>
      <p className="num font-display text-3xl font-semibold text-navy">{value}</p>
      <p className="mt-1 text-sm text-muted-foreground">{label}</p>
      <ArrowUpRight className="absolute right-4 top-4 h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
    </Link>
  );
}
