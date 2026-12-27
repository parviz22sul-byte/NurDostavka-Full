import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Search, Users } from "lucide-react";
import { useAdmin } from "@/lib/AdminStore";
import { Avatar, Empty, PageHeader, Pill } from "@/components/admin/Bits";

export default function Senders() {
  const { senders, orders } = useAdmin();
  const [q, setQ] = useState<string>("");

  const orderCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const o of orders) if (!o.deleted) m.set(o.senderId, (m.get(o.senderId) ?? 0) + 1);
    return m;
  }, [orders]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return senders
      .filter((u) => !needle || `${u.name} ${u.phone} ${u.workPhone ?? ""}`.toLowerCase().includes(needle))
      .sort((a, b) => (orderCount.get(b.id) ?? 0) - (orderCount.get(a.id) ?? 0));
  }, [senders, q, orderCount]);

  return (
    <div>
      <PageHeader title="Отправители" subtitle={`Всего: ${senders.length}`} />
      <div className="relative mb-4">
        <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Имя или номер телефона"
          className="h-11 w-full rounded-xl border bg-card pl-10 pr-4 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20"
        />
      </div>
      <div className="panel overflow-hidden">
        {shown.length === 0 ? (
          <Empty icon={<Users className="h-6 w-6" />} title="Отправителей не найдено" />
        ) : (
          <ul className="divide-y">
            {shown.map((u) => (
              <li key={u.id}>
                <Link to={`/senders/${u.id}`} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-muted/50 md:px-5">
                  <Avatar name={u.name} size={42} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-semibold text-navy">{u.name || "Без имени"}</p>
                      {u.deletionRequestedAt && <Pill tone="red">Удаление</Pill>}
                    </div>
                    <p className="num text-sm text-muted-foreground">
                      {u.phone}
                      {u.workPhone ? ` · раб. ${u.workPhone}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="num font-display text-lg font-semibold text-navy">{orderCount.get(u.id) ?? 0}</p>
                    <p className="text-xs text-muted-foreground">заказов</p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
