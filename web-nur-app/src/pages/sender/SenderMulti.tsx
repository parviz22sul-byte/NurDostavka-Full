import { useMemo } from "react";
import { useParams } from "react-router-dom";
import { Boxes, MapPin } from "lucide-react";
import { Empty, Screen, TopBar } from "@/components/app/Shell";
import { OrderCard, StatusPill } from "@/components/app/OrderBits";
import { money, prettyPhone } from "@/lib/format";
import { useMultiOrders, useOrderSettings, useOrders } from "@/lib/useCloud";

/** Sender's multi-order overview: pickup point and every sub-order with its status. */
export default function SenderMulti() {
  const { id } = useParams<{ id: string }>();
  const multis = useMultiOrders();
  const orders = useOrders();
  const settings = useOrderSettings();

  const multi = useMemo(() => multis.find((m) => m.id === id), [multis, id]);
  const subs = useMemo(
    () => orders.filter((o) => o.multiOrderId === id).sort((a, b) => a.createdAt - b.createdAt),
    [orders, id],
  );

  if (!multi) {
    return (
      <>
        <TopBar title="Мульти-заказ" back="/sender" />
        <Screen>
          <Empty icon={Boxes} title="Заказ не найден" text="Возможно, страница устарела — вернитесь назад." />
        </Screen>
      </>
    );
  }

  const done = subs.filter((o) => o.status === "COMPLETED").length;

  return (
    <>
      <TopBar title={multi.number} back="/sender" />
      <Screen className="space-y-4">
        <div className="card-soft flex items-center justify-between p-4">
          <div>
            <p className="text-sm text-muted-foreground">
              {multi.status === "SEARCHING" ? "Ищем курьера" : `${done} из ${subs.length} доставлено`}
            </p>
            <p className="font-display text-xl font-semibold">{money(subs.length * multi.pricePerOrder)}</p>
          </div>
          <StatusPill status={multi.status === "SEARCHING" ? "SEARCHING" : multi.status === "COMPLETED" ? "COMPLETED" : "IN_TRANSIT"} />
        </div>

        {multi.courierName ? (
          <p className="px-1 text-sm text-muted-foreground">Курьер: {multi.courierName}</p>
        ) : null}

        <div className="card-soft flex items-start gap-2.5 p-4">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" />
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Забрать все посылки</p>
            <p className="font-medium leading-snug">{multi.fromAddress}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{prettyPhone(multi.senderPhone)}</p>
          </div>
        </div>

        <div className="space-y-3">
          {subs.map((o, i) => (
            <div key={o.id}>
              <p className="mb-1.5 px-1 text-xs font-semibold text-muted-foreground">Доставка {i + 1}</p>
              <OrderCard order={o} to={`/sender/order/${o.id}`} settings={settings} />
            </div>
          ))}
        </div>
      </Screen>
    </>
  );
}
