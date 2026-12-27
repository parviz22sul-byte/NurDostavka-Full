import { useMemo, useState } from "react";
import { Archive, ClipboardList } from "lucide-react";
import { Empty, Screen, TopBar } from "@/components/app/Shell";
import { OrderCard } from "@/components/app/OrderBits";
import { cn } from "@/lib/utils";
import { isActive, isFinished, money, orderPrice } from "@/lib/format";
import { useNow, useOrderSettings, useOrders } from "@/lib/useCloud";
import { useCourier } from "./CourierLayout";

export default function CourierActive() {
  const { user } = useCourier();
  const orders = useOrders();
  const settings = useOrderSettings();
  const now = useNow();
  const [tab, setTab] = useState<"active" | "done">("active");

  const active = useMemo(() => orders.filter((o) => o.courierId === user.id && isActive(o)), [orders, user.id]);
  const done = useMemo(
    () =>
      orders
        .filter((o) => o.courierId === user.id && isFinished(o))
        .sort((a, b) => (b.completedAt ?? b.updatedAt) - (a.completedAt ?? a.updatedAt)),
    [orders, user.id],
  );
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const todayDone = done.filter((o) => o.status === "COMPLETED" && (o.completedAt ?? 0) >= dayStart.getTime());
  const todayEarned = todayDone.reduce((s, o) => s + orderPrice(o, settings), 0);
  const list = tab === "active" ? active : done;

  return (
    <>
      <TopBar title="Мои заказы" />
      <Screen>
        <div className="mb-4 grid grid-cols-2 gap-3">
          <div className="card-soft p-4">
            <p className="font-display text-2xl font-semibold">{todayDone.length}</p>
            <p className="text-sm text-muted-foreground">доставлено сегодня</p>
          </div>
          <div className="card-soft p-4">
            <p className="font-display text-2xl font-semibold">{money(todayEarned)}</p>
            <p className="text-sm text-muted-foreground">наличными сегодня</p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-secondary p-1">
          {(
            [
              ["active", `В работе · ${active.length}`],
              ["done", "Архив"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cn("press h-10 rounded-xl text-sm font-semibold", tab === k ? "bg-card shadow-sm" : "text-muted-foreground")}
            >
              {l}
            </button>
          ))}
        </div>

        {list.length === 0 ? (
          tab === "active" ? (
            <Empty icon={ClipboardList} title="Нет заказов в работе" text="Возьмите заказ во вкладке «Заказы»." />
          ) : (
            <Empty icon={Archive} title="Архив пуст" text="Завершённые заказы появятся здесь." />
          )
        ) : (
          <div className="space-y-3">
            {list.map((o) => (
              <OrderCard key={o.id} order={o} to={`/courier/order/${o.id}`} settings={settings} now={now} />
            ))}
          </div>
        )}
      </Screen>
    </>
  );
}
