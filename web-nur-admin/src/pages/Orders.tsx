import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Layers, Package, Search } from "lucide-react";
import { useAdmin } from "@/lib/AdminStore";
import { ACTIVE_STATUSES, DONE_STATUSES, money, orderPrice, when } from "@/lib/format";
import { Chips, Empty, PageHeader, Pill, StatusPill } from "@/components/admin/Bits";
import type { Order } from "@/lib/types";

type Filter = "all" | "searching" | "active" | "done" | "cancelled" | "deleted";

const MATCH: Record<Filter, (o: Order) => boolean> = {
  all: (o) => !o.deleted,
  searching: (o) => !o.deleted && o.status === "SEARCHING",
  active: (o) => !o.deleted && ACTIVE_STATUSES.includes(o.status),
  done: (o) => !o.deleted && DONE_STATUSES.includes(o.status),
  cancelled: (o) => !o.deleted && o.status === "CANCELLED",
  deleted: (o) => !!o.deleted,
};

export default function Orders() {
  const { orders, multiOrders, orderSettings } = useAdmin();
  const [params, setParams] = useSearchParams();
  const filter = (params.get("f") as Filter) || "all";
  const [q, setQ] = useState<string>("");

  const counts = useMemo(() => {
    const c = {} as Record<Filter, number>;
    (Object.keys(MATCH) as Filter[]).forEach((k) => (c[k] = orders.filter(MATCH[k]).length));
    return c;
  }, [orders]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return orders.filter(MATCH[filter]).filter((o) => {
      if (!needle) return true;
      return [o.number, o.senderName, o.senderPhone, o.recipientPhone, o.courierName, o.fromAddress, o.toAddress]
        .filter(Boolean)
        .some((s) => String(s).toLowerCase().includes(needle));
    });
  }, [orders, filter, q]);

  const multiNumber = useMemo(() => new Map(multiOrders.map((m) => [m.id, m.number])), [multiOrders]);

  return (
    <div>
      <PageHeader title="Заказы" subtitle={`Всего: ${counts.all}`} />
      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Номер заказа, имя, телефон, адрес"
            className="h-11 w-full rounded-xl border bg-card pl-10 pr-4 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20"
          />
        </div>
        <Chips<Filter>
          value={filter}
          onChange={(v) => setParams(v === "all" ? {} : { f: v })}
          options={[
            { value: "all", label: "Все", count: counts.all },
            { value: "searching", label: "Ищут курьера", count: counts.searching },
            { value: "active", label: "В доставке", count: counts.active },
            { value: "done", label: "Доставлены", count: counts.done },
            { value: "cancelled", label: "Отменены", count: counts.cancelled },
            { value: "deleted", label: "Удалённые", count: counts.deleted },
          ]}
        />
      </div>

      <div className="panel overflow-hidden">
        {shown.length === 0 ? (
          <Empty icon={<Package className="h-6 w-6" />} title="Нет заказов" text="Измените фильтр или поиск" />
        ) : (
          <>
            <table className="hidden w-full text-sm md:table">
              <thead className="bg-muted/60 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-semibold">Заказ</th>
                  <th className="px-3 py-3 font-semibold">Маршрут</th>
                  <th className="px-3 py-3 font-semibold">Отправитель</th>
                  <th className="px-3 py-3 font-semibold">Курьер</th>
                  <th className="px-5 py-3 text-right font-semibold">Цена</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {shown.map((o) => (
                  <tr key={o.id} className="group cursor-pointer transition-colors hover:bg-muted/40">
                    <td className="px-5 py-3.5">
                      <Link to={`/orders/${o.id}`} className="block">
                        <div className="flex items-center gap-2">
                          <span className="num font-semibold text-navy">№{o.number}</span>
                          {o.multiOrderId && (
                            <Pill tone="gold">
                              <Layers className="h-3 w-3" />
                              {multiNumber.get(o.multiOrderId) ?? "мульти"}
                            </Pill>
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <StatusPill status={o.status} />
                          <span className="text-xs text-muted-foreground">{when(o.createdAt)}</span>
                        </div>
                      </Link>
                    </td>
                    <td className="max-w-[260px] px-3 py-3.5">
                      <Link to={`/orders/${o.id}`} className="block">
                        <p className="truncate text-navy">{o.fromAddress}</p>
                        <p className="truncate text-muted-foreground">→ {o.toAddress}</p>
                      </Link>
                    </td>
                    <td className="px-3 py-3.5">
                      <p className="font-medium text-navy">{o.senderName}</p>
                      <p className="num text-xs text-muted-foreground">{o.senderPhone}</p>
                    </td>
                    <td className="px-3 py-3.5 text-navy">{o.courierName || <span className="text-muted-foreground">—</span>}</td>
                    <td className="num px-5 py-3.5 text-right font-semibold text-navy">{money(orderPrice(o, orderSettings))}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <ul className="divide-y md:hidden">
              {shown.map((o) => (
                <li key={o.id}>
                  <Link to={`/orders/${o.id}`} className="block px-4 py-3.5 active:bg-muted/60">
                    <div className="flex items-center justify-between gap-2">
                      <span className="num font-semibold text-navy">№{o.number}</span>
                      <span className="num text-sm font-semibold text-navy">{money(orderPrice(o, orderSettings))}</span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <StatusPill status={o.status} />
                      {o.multiOrderId && <Pill tone="gold">мульти</Pill>}
                      <span className="text-xs text-muted-foreground">{when(o.createdAt)}</span>
                    </div>
                    <p className="mt-2 truncate text-sm text-navy">{o.fromAddress}</p>
                    <p className="truncate text-sm text-muted-foreground">→ {o.toAddress}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {o.senderName}
                      {o.courierName ? ` · курьер ${o.courierName}` : ""}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
