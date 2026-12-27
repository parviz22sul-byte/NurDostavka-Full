import { useMemo } from "react";
import { Archive } from "lucide-react";
import { Empty, Screen, TopBar } from "@/components/app/Shell";
import { OrderCard } from "@/components/app/OrderBits";
import { money, orderPrice } from "@/lib/format";
import { useOrderSettings, useOrders } from "@/lib/useCloud";
import { useCourier } from "./CourierLayout";

/** Completed deliveries of this courier — web port of CourierArchive. */
export default function CourierArchive() {
  const { user } = useCourier();
  const orders = useOrders();
  const settings = useOrderSettings();

  const done = useMemo(
    () => orders.filter((o) => o.courierId === user.id && o.status === "COMPLETED"),
    [orders, user.id],
  );
  const total = done.reduce((sum, o) => sum + orderPrice(o, settings), 0);

  return (
    <>
      <TopBar title="Архив" back="/courier/profile" />
      <Screen>
        {done.length > 0 ? (
          <div className="card-soft mb-4 flex items-center justify-between p-4">
            <span className="text-sm text-muted-foreground">Заработано за {done.length} заказов</span>
            <span className="font-display text-lg font-semibold text-success">{money(total)}</span>
          </div>
        ) : null}
        {done.length === 0 ? (
          <Empty icon={Archive} title="Архив пуст" text="Завершённые заказы появятся здесь после доставки." />
        ) : (
          <div className="space-y-3">
            {done.map((o) => (
              <OrderCard key={o.id} order={o} to={`/courier/order/${o.id}`} settings={settings} />
            ))}
          </div>
        )}
      </Screen>
    </>
  );
}
