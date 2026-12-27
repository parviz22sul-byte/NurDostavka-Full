import { Link } from "react-router-dom";
import { Boxes, Check, ChevronRight, MapPin, Navigation } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  MULTI_STATUS_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  TARIFF_EMOJI,
  TARIFF_LABEL,
  money,
  orderPrice,
  timeAgo,
} from "@/lib/format";
import type { MultiOrder, Order, OrderSettings, OrderStatus } from "@/lib/types";

export function StatusPill({ status, className }: { status: OrderStatus; className?: string }) {
  const tone = STATUS_TONE[status];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold",
        tone === "gold" && "bg-gold-soft text-gold-deep",
        tone === "navy" && "bg-navy/10 text-navy",
        tone === "success" && "bg-success-soft text-success",
        tone === "danger" && "bg-danger-soft text-destructive",
        tone === "muted" && "bg-muted text-muted-foreground",
        className,
      )}
    >
      {tone === "gold" ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold-deep" /> : null}
      {STATUS_LABEL[status]}
    </span>
  );
}

export function RouteBlock({ from, to, compact }: { from: string; to: string; compact?: boolean }) {
  return (
    <div className="relative flex gap-3">
      <div className="flex flex-col items-center pt-1">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-navy">
          <Navigation className="h-2.5 w-2.5 fill-gold text-gold" />
        </span>
        <span className="route-line my-1 w-[2px] flex-1" />
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold">
          <MapPin className="h-3 w-3 text-navy" />
        </span>
      </div>
      <div className={cn("min-w-0 flex-1", compact ? "space-y-2.5" : "space-y-4")}>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Откуда</p>
          <p className={cn("font-medium leading-snug", compact ? "truncate text-[15px]" : "text-[16px]")}>{from}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Куда</p>
          <p className={cn("font-medium leading-snug", compact ? "truncate text-[15px]" : "text-[16px]")}>{to}</p>
        </div>
      </div>
    </div>
  );
}

export function OrderCard({
  order,
  to,
  settings,
  now,
  highlight,
}: {
  order: Order;
  to: string;
  settings: OrderSettings;
  now?: number;
  highlight?: boolean;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "card-soft press block p-4 animate-rise",
        highlight && "ring-2 ring-gold/70",
      )}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-display text-[13px] font-semibold text-navy">{order.number}</span>
          <span className="text-xs text-muted-foreground">· {timeAgo(order.createdAt, now)}</span>
        </div>
        <StatusPill status={order.status} />
      </div>
      <RouteBlock from={order.fromAddress} to={order.toAddress} compact />
      <div className="mt-3.5 flex items-center justify-between border-t border-dashed border-border pt-3">
        <span className="truncate pr-2 text-sm text-muted-foreground">
          {TARIFF_EMOJI[order.tariff ?? "WALK"]} {TARIFF_LABEL[order.tariff ?? "WALK"]}
          {order.description ? ` · ${order.description}` : ""}
        </span>
        <span className="flex items-center gap-1 whitespace-nowrap font-display text-[15px] font-semibold">
          {money(orderPrice(order, settings))}
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </span>
      </div>
    </Link>
  );
}

const MULTI_TONE: Record<MultiOrder["status"], "gold" | "navy" | "success"> = {
  SEARCHING: "gold",
  IN_PROGRESS: "navy",
  COMPLETED: "success",
};

/** Group card for a multi-order — deliveries count, progress and total price. */
export function MultiOrderCard({
  multi,
  subs,
  to,
  highlight,
}: {
  multi: MultiOrder;
  subs: Order[];
  to: string;
  highlight?: boolean;
}) {
  const done = subs.filter((o) => o.status === "COMPLETED" || o.status === "DELIVERED").length;
  const cancelled = subs.filter((o) => o.status === "CANCELLED").length;
  const tone = MULTI_TONE[multi.status];
  return (
    <Link to={to} className={cn("card-soft press block p-4 animate-rise", highlight && "ring-2 ring-gold/70")}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-navy">
            <Boxes className="h-4 w-4 text-gold" />
          </span>
          <span className="font-display text-[13px] font-semibold text-navy">{multi.number}</span>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-semibold",
            tone === "gold" && "bg-gold-soft text-gold-deep",
            tone === "navy" && "bg-navy/10 text-navy",
            tone === "success" && "bg-success-soft text-success",
          )}
        >
          {tone === "gold" ? <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold-deep" /> : null}
          {MULTI_STATUS_LABEL[multi.status]}
        </span>
      </div>
      <RouteBlock from={multi.fromAddress} to={subs[0]?.toAddress ?? "—"} compact />
      <div className="mt-3.5 flex items-center justify-between border-t border-dashed border-border pt-3">
        <span className="text-sm text-muted-foreground">
          {multi.status === "SEARCHING"
            ? `${subs.length} ${subs.length === 1 ? "доставка" : subs.length < 5 ? "доставки" : "доставок"}`
            : `${done}/${subs.length} доставлено${cancelled ? ` · ${cancelled} отм.` : ""}`}
        </span>
        <span className="flex items-center gap-1 whitespace-nowrap font-display text-[15px] font-semibold">
          {money(subs.length * (multi.pricePerOrder ?? 0))}
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </span>
      </div>
    </Link>
  );
}

const STEPS: { key: OrderStatus[]; label: string }[] = [
  { key: ["SEARCHING"], label: "Поиск курьера" },
  { key: ["FOUND"], label: "Курьер принял заказ" },
  { key: ["GOING"], label: "Едет за посылкой" },
  { key: ["PICKED_UP", "IN_TRANSIT"], label: "В пути к получателю" },
  { key: ["DELIVERED", "COMPLETED"], label: "Доставлено" },
];

export function StatusSteps({ status }: { status: OrderStatus }) {
  const current = STEPS.findIndex((s) => s.key.includes(status));
  return (
    <ol className="space-y-0">
      {STEPS.map((s, i) => {
        const done = i < current || status === "COMPLETED" || status === "DELIVERED";
        const active = i === current && !done;
        return (
          <li key={s.label} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span
                className={cn(
                  "flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold transition-colors",
                  done && "border-success bg-success text-white",
                  active && "animate-pulse-ring border-gold bg-gold text-navy",
                  !done && !active && "border-border bg-card text-muted-foreground",
                )}
              >
                {done ? <Check className="h-4 w-4" strokeWidth={3} /> : i + 1}
              </span>
              {i < STEPS.length - 1 ? (
                <span className={cn("my-0.5 h-6 w-[2px]", done ? "bg-success" : "bg-border")} />
              ) : null}
            </div>
            <p
              className={cn(
                "pt-1 text-[15px]",
                active ? "font-semibold text-foreground" : done ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {s.label}
            </p>
          </li>
        );
      })}
    </ol>
  );
}
