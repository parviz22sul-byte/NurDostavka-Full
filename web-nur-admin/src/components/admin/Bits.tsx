import { memo, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { initials, STATUS_LABEL, VERIFICATION_LABEL } from "@/lib/format";
import type { OrderStatus, PaymentStatus, Verification } from "@/lib/types";

type Tone = "gold" | "green" | "red" | "blue" | "gray" | "orange";

const TONE: Record<Tone, string> = {
  gold: "bg-gold-soft text-[hsl(36_80%_30%)] ring-gold/30",
  green: "bg-success-soft text-success ring-success/25",
  red: "bg-danger-soft text-destructive ring-destructive/20",
  blue: "bg-sky-50 text-sky-700 ring-sky-200",
  gray: "bg-muted text-muted-foreground ring-border",
  orange: "bg-warning-soft text-warning ring-warning/25",
};

export const Pill = memo(function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset",
        TONE[tone],
      )}
    >
      {children}
    </span>
  );
});

const STATUS_TONE: Record<OrderStatus, Tone> = {
  SEARCHING: "gold",
  FOUND: "blue",
  GOING: "blue",
  PICKED_UP: "blue",
  IN_TRANSIT: "blue",
  DELIVERED: "green",
  COMPLETED: "green",
  CANCELLED: "red",
};

export function StatusPill({ status }: { status: OrderStatus }) {
  return <Pill tone={STATUS_TONE[status] ?? "gray"}>{STATUS_LABEL[status] ?? status}</Pill>;
}

const VER_TONE: Record<Verification, Tone> = {
  NOT_STARTED: "gray",
  PENDING: "orange",
  APPROVED: "green",
  REJECTED: "red",
};

export function VerificationPill({ v }: { v?: Verification }) {
  const s = v ?? "NOT_STARTED";
  return <Pill tone={VER_TONE[s]}>{VERIFICATION_LABEL[s]}</Pill>;
}

const PAY_LABEL: Record<PaymentStatus, string> = { PENDING: "На проверке", APPROVED: "Одобрено", REJECTED: "Отклонено" };
const PAY_TONE: Record<PaymentStatus, Tone> = { PENDING: "orange", APPROVED: "green", REJECTED: "red" };

export function PaymentPill({ s }: { s: PaymentStatus }) {
  return <Pill tone={PAY_TONE[s]}>{PAY_LABEL[s]}</Pill>;
}

export const Avatar = memo(function Avatar({
  name,
  online,
  size = 40,
}: {
  name?: string;
  online?: boolean;
  size?: number;
}) {
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <div
        className="flex h-full w-full items-center justify-center rounded-full bg-navy font-display text-gold"
        style={{ fontSize: size * 0.34 }}
      >
        {initials(name)}
      </div>
      {online !== undefined && (
        <span
          className={cn(
            "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-card",
            online ? "live-dot bg-success" : "bg-muted-foreground/40",
          )}
        />
      )}
    </div>
  );
});

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 animate-rise">
      <div>
        <h1 className="text-2xl font-semibold text-navy md:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ icon, title, text }: { icon: ReactNode; title: string; text?: string }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gold-soft text-[hsl(36_80%_35%)]">
        {icon}
      </div>
      <p className="font-semibold text-navy">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-muted-foreground">{text}</p>}
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-dashed py-2.5 last:border-0">
      <span className="shrink-0 text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm font-medium text-navy">{children}</span>
    </div>
  );
}

export function Chips<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-thin md:mx-0 md:flex-wrap md:px-0">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all active:scale-95",
            value === o.value
              ? "border-navy bg-navy text-white shadow-sm"
              : "bg-card text-muted-foreground hover:border-navy/30 hover:text-navy",
          )}
        >
          {o.label}
          {o.count !== undefined && o.count > 0 && (
            <span
              className={cn(
                "num rounded-full px-1.5 text-[11px] font-bold",
                value === o.value ? "bg-gold text-navy" : "bg-muted text-muted-foreground",
              )}
            >
              {o.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
