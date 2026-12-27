import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bike, Search, Star } from "lucide-react";
import { useAdmin } from "@/lib/AdminStore";
import { isBlocked, money, transportEmoji } from "@/lib/format";
import { Avatar, Chips, Empty, PageHeader, Pill, VerificationPill } from "@/components/admin/Bits";
import type { User } from "@/lib/types";

type Filter = "all" | "online" | "pending" | "approved" | "blocked" | "debt";

const MATCH: Record<Filter, (u: User) => boolean> = {
  all: () => true,
  online: (u) => !!u.online,
  pending: (u) => u.verification === "PENDING",
  approved: (u) => u.verification === "APPROVED",
  blocked: (u) => isBlocked(u),
  debt: (u) => Number(u.debt ?? 0) > 0,
};

export default function Couriers() {
  const { couriers } = useAdmin();
  const [params, setParams] = useSearchParams();
  const filter = (params.get("f") as Filter) || "all";
  const [q, setQ] = useState<string>("");

  const counts = useMemo(() => {
    const c = {} as Record<Filter, number>;
    (Object.keys(MATCH) as Filter[]).forEach((k) => (c[k] = couriers.filter(MATCH[k]).length));
    return c;
  }, [couriers]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return couriers
      .filter(MATCH[filter])
      .filter((u) => !needle || `${u.name} ${u.phone}`.toLowerCase().includes(needle))
      .sort((a, b) => {
        if (a.verification === "PENDING" && b.verification !== "PENDING") return -1;
        if (b.verification === "PENDING" && a.verification !== "PENDING") return 1;
        return Number(!!b.online) - Number(!!a.online) || a.name.localeCompare(b.name);
      });
  }, [couriers, filter, q]);

  return (
    <div>
      <PageHeader title="Курьеры" subtitle={`Всего: ${counts.all} · онлайн: ${counts.online}`} />
      <div className="mb-4 space-y-3">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Имя или номер телефона"
            className="h-11 w-full rounded-xl border bg-card pl-10 pr-4 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20"
          />
        </div>
        <Chips<Filter>
          value={filter}
          onChange={(v) => setParams(v === "all" ? {} : { f: v })}
          options={[
            { value: "all", label: "Все", count: counts.all },
            { value: "online", label: "Онлайн", count: counts.online },
            { value: "pending", label: "На проверке", count: counts.pending },
            { value: "approved", label: "Подтверждены", count: counts.approved },
            { value: "blocked", label: "Заблокированы", count: counts.blocked },
            { value: "debt", label: "С долгом", count: counts.debt },
          ]}
        />
      </div>

      {shown.length === 0 ? (
        <div className="panel">
          <Empty icon={<Bike className="h-6 w-6" />} title="Курьеров не найдено" />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((u, i) => (
            <Link
              key={u.id}
              to={`/couriers/${u.id}`}
              className="panel flex flex-col gap-3 p-4 transition-all hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.99] animate-rise"
              style={{ animationDelay: `${Math.min(i, 12) * 30}ms` }}
            >
              <div className="flex items-center gap-3">
                <Avatar name={u.name} online={!!u.online} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold text-navy">{u.name || "Без имени"}</p>
                  <p className="num text-sm text-muted-foreground">{u.phone}</p>
                </div>
                <span className="text-xl">{transportEmoji(u.transportType)}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <VerificationPill v={u.verification} />
                {isBlocked(u) && <Pill tone="red">Заблокирован</Pill>}
                {Number(u.debt ?? 0) > 0 && <Pill tone="orange">Долг {money(u.debt)}</Pill>}
              </div>
              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <span className="flex items-center gap-1 text-navy">
                  <Star className="h-4 w-4 fill-gold text-gold" />
                  <b className="num">{Number(u.rating ?? 5).toFixed(1)}</b>
                </span>
                <span className="text-muted-foreground">
                  Баланс <b className="num text-navy">{money(u.balance)}</b>
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
