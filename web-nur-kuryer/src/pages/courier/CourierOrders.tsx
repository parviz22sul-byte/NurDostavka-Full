import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Boxes, PackageSearch } from "lucide-react";
import { toast } from "sonner";
import { Empty, Screen } from "@/components/app/Shell";
import { MultiOrderCard, OrderCard, RouteBlock } from "@/components/app/OrderBits";
import { cn } from "@/lib/utils";
import { takeBlocker, takeOrder } from "@/lib/actions";
import { TARIFF_EMOJI, TARIFF_LABEL, isActive, isFinished, money, orderPrice } from "@/lib/format";
import { useMultiOrders, useNow, useOrderSettings, useOrders } from "@/lib/useCloud";
import { useCourier } from "./CourierLayout";
import type { Order } from "@/lib/types";

const TABS = ["Доступные", "Мои", "Завершённые"] as const;

/** Вкладка «Заказы» — как в приложении: сегменты «Доступные / Мои / Завершённые». */
export default function CourierOrders() {
  const { user } = useCourier();
  const orders = useOrders();
  const multiOrders = useMultiOrders();
  const settings = useOrderSettings();
  const now = useNow();
  const navigate = useNavigate();
  const [tab, setTab] = useState<number>(0);

  const subsOf = useMemo(() => new Map(orders.map((o) => [o.id, o])), [orders]);
  const available = useMemo(() => orders.filter((o) => o.status === "SEARCHING" && !o.deleted && !o.courierId && !o.multiOrderId), [orders]);
  const availableMultis = useMemo(
    () => multiOrders.filter((m) => m.status === "SEARCHING" && m.orderIds.every((oid) => !subsOf.get(oid)?.deleted)),
    [multiOrders, subsOf],
  );
  const mine = useMemo(() => orders.filter((o) => o.courierId === user.id && isActive(o)), [orders, user.id]);
  const done = useMemo(
    () =>
      orders
        .filter((o) => o.courierId === user.id && isFinished(o))
        .sort((a, b) => (b.completedAt ?? b.updatedAt) - (a.completedAt ?? a.updatedAt)),
    [orders, user.id],
  );
  const blocker = takeBlocker(user);

  const take = async (order: Order) => {
    if (blocker) {
      toast.error(blocker);
      return;
    }
    const err = await takeOrder(user, order.id);
    if (err) toast.error(err);
    else toast.success("Заказ ваш! Езжайте за посылкой.");
  };

  return (
    <Screen className="pt-6">
      <h1 className="font-display text-[26px] font-bold leading-tight">Заказы</h1>
      <div className="mt-4 grid grid-cols-3 gap-1 rounded-2xl bg-[#e2e8f0] p-1">
        {TABS.map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setTab(i)}
            className={cn(
              "press h-10 rounded-xl text-[13px] font-bold transition-colors",
              tab === i ? "bg-white text-navy" : "text-[#64748b]",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {tab === 0 ? (
          <>
            {availableMultis.map((m) => (
              <MultiOrderCard
                key={m.id}
                multi={m}
                subs={m.orderIds.flatMap((oid) => {
                  const o = subsOf.get(oid);
                  return o ? [o] : [];
                })}
                to={`/courier/multi/${m.id}`}
                highlight
              />
            ))}
            {available.map((o) => (
              <AvailableOrderCard
                key={o.id}
                order={o}
                price={money(orderPrice(o, settings))}
                busy={false}
                onOpen={() => navigate(`/courier/order/${o.id}`)}
                onTake={() => void take(o)}
              />
            ))}
            {available.length === 0 && availableMultis.length === 0 ? (
              <Empty icon={PackageSearch} title="Пока нет новых заказов" text="Список обновляется сам — новые появятся здесь автоматически." />
            ) : null}
          </>
        ) : (
          <>
            {(tab === 1 ? mine : done).map((o) => (
              <OrderCard key={o.id} order={o} to={`/courier/order/${o.id}`} settings={settings} now={now} />
            ))}
            {(tab === 1 ? mine : done).length === 0 ? (
              <Empty
                icon={Boxes}
                title={tab === 1 ? "Нет заказов в работе" : "Пока пусто"}
                text={tab === 1 ? "Возьмите заказ во вкладке «Доступные»." : "Завершённые заказы появятся здесь."}
              />
            ) : null}
          </>
        )}
      </div>
    </Screen>
  );
}

/** Карточка доступного заказа — как в приложении: цена, тариф, маршрут, вес и кнопка «Взять заказ». */
function AvailableOrderCard({
  order,
  price,
  busy,
  onOpen,
  onTake,
}: {
  order: Order;
  price: string;
  busy: boolean;
  onOpen: () => void;
  onTake: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter") onOpen();
      }}
      className="card-soft press block cursor-pointer p-4 animate-rise"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="font-display text-[20px] font-extrabold text-navy">{price}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#dbeafe] px-2.5 py-1 text-[12px] font-semibold text-[#1d4ed8]">
          {TARIFF_EMOJI[order.tariff]} {TARIFF_LABEL[order.tariff]}
        </span>
      </div>
      <RouteBlock from={order.fromAddress} to={order.toAddress} compact />
      {order.weight ? <p className="mt-2.5 text-sm text-muted-foreground">Вес: {order.weight}</p> : null}
      <div className="mt-3.5">
        <button
          type="button"
          disabled={busy}
          onClick={(e) => {
            e.stopPropagation();
            onTake();
          }}
          className="press gold-btn flex h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold disabled:opacity-50"
        >
          Взять заказ
        </button>
      </div>
    </div>
  );
}
