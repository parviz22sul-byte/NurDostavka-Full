import { useMemo, useState } from "react";
import { Archive } from "lucide-react";
import { cn } from "@/lib/utils";
import { Empty, Screen } from "@/components/app/Shell";
import { OrderCard } from "@/components/app/OrderBits";
import { isActive, isFinished } from "@/lib/format";
import { useNow, useOrderSettings, useOrders } from "@/lib/useCloud";
import { useSender } from "./SenderLayout";

/** Вкладка «Заказы» — как в приложении: сегменты «Активные / Завершённые». */
export default function SenderHistory() {
  const { user } = useSender();
  const orders = useOrders();
  const settings = useOrderSettings();
  const now = useNow();
  const [tab, setTab] = useState<number>(0);

  const mine = useMemo(() => orders.filter((o) => o.senderId === user.id), [orders, user.id]);
  const active = useMemo(() => mine.filter((o) => isActive(o)), [mine]);
  const done = useMemo(() => mine.filter((o) => isFinished(o)), [mine]);
  const list = tab === 0 ? active : done;

  return (
    <Screen className="pt-6">
      <h1 className="font-display text-[26px] font-bold leading-tight">Заказы</h1>
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-2xl bg-[#e2e8f0] p-1">
        {["Активные", "Завершённые"].map((label, i) => (
          <button
            key={label}
            type="button"
            onClick={() => setTab(i)}
            className={cn(
              "press h-10 rounded-xl text-[13px] font-bold transition-colors",
              tab === i ? "bg-white text-navy" : "text-muted-foreground",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        {list.length === 0 ? (
          <Empty
            icon={Archive}
            title={tab === 0 ? "Нет активных заказов" : "Пока пусто"}
            text={tab === 0 ? "Создайте заказ — ближайший курьер примет его за пару минут." : "Здесь появятся доставленные и отменённые заказы."}
          />
        ) : (
          <div className="space-y-3">
            {list.map((o) => (
              <OrderCard key={o.id} order={o} to={`/sender/order/${o.id}`} settings={settings} now={now} />
            ))}
          </div>
        )}
      </div>
    </Screen>
  );
}
