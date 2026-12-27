import { type ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { ChevronLeft, WifiOff, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useCloudStatus } from "@/lib/useCloud";

/** Phone-width column; on desktop it floats centered like a device. */
export function AppFrame({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className="min-h-[100dvh] bg-[#010509] md:py-6">
      <div
        className={cn(
          "relative mx-auto flex min-h-[100dvh] w-full max-w-[480px] flex-col bg-[#020617] text-white md:min-h-[calc(100dvh-3rem)] md:overflow-hidden md:rounded-[2.2rem] md:shadow-[0_30px_80px_-30px_rgba(12,22,48,0.55)]",
          className,
        )}
      >
        {children}
      </div>
    </div>
  );
}

export function OfflineBanner() {
  const { online } = useCloudStatus();
  if (online) return null;
  return (
    <div className="flex items-center justify-center gap-2 bg-warning-soft px-4 py-2 text-xs font-medium text-warning">
      <WifiOff className="h-3.5 w-3.5" /> Нет связи — изменения отправятся автоматически
    </div>
  );
}

export function TopBar({
  title,
  back,
  right,
  dark,
}: {
  title: string;
  back?: boolean | string;
  right?: ReactNode;
  dark?: boolean;
}) {
  const navigate = useNavigate();
  return (
    <header
      className={cn(
        "safe-top sticky top-0 z-30 border-b border-white/10 bg-[#020617]/85 text-white backdrop-blur-xl",
        dark && "night",
      )}
    >
      <div className="flex h-14 items-center gap-2 px-3">
        {back ? (
          <button
            type="button"
            aria-label="Назад"
            onClick={() => (typeof back === "string" ? navigate(back) : navigate(-1))}
            className="press -ml-1 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/15"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        ) : (
          <div className="w-2" />
        )}
        <h1 className="flex-1 truncate text-[17px] font-semibold">{title}</h1>
        {right}
      </div>
      <OfflineBanner />
    </header>
  );
}

export interface TabItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: number;
}

export function TabBar({ items }: { items: TabItem[] }) {
  return (
    <nav className="safe-bottom sticky bottom-0 z-30 px-4 pb-3 pt-2">
      <div
        className="tabbar grid rounded-[28px] border border-white/10 py-1.5 shadow-[0_16px_40px_-18px_rgba(0,0,0,0.8)]"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            className={({ isActive }) =>
              cn(
                "press relative flex flex-col items-center gap-1 py-1 text-[11px] font-medium",
                isActive ? "text-[#38bdf8]" : "text-[#94a3b8]/70",
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    "flex h-8 w-14 items-center justify-center rounded-[14px] transition-colors",
                    isActive && "bg-[#0ea5e9]/20",
                  )}
                >
                  <it.icon className="h-[22px] w-[22px]" strokeWidth={isActive ? 2.4 : 2} />
                </span>
                {it.label}
                {it.badge ? (
                  <span className="absolute right-[calc(50%-24px)] top-1.5 min-w-[18px] rounded-full bg-destructive px-1 text-center text-[10px] font-bold leading-[18px] text-white">
                    {it.badge > 9 ? "9+" : it.badge}
                  </span>
                ) : null}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}

export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return <main className={cn("flex-1 px-4 pb-6 pt-4", className)}>{children}</main>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2.5 mt-6 flex items-center justify-between px-1 first:mt-0">
      <h2 className="text-[13px] font-semibold uppercase tracking-wider text-muted-foreground">{children}</h2>
      {action}
    </div>
  );
}

export function Empty({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="card-soft flex flex-col items-center px-6 py-10 text-center animate-rise">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0ea5e9]/15">
        <Icon className="h-8 w-8 text-[#38bdf8]" />
      </div>
      <p className="text-base font-semibold">{title}</p>
      {text ? <p className="mt-1.5 max-w-[280px] text-sm text-[#64748b]">{text}</p> : null}
      {children ? <div className="mt-5 w-full">{children}</div> : null}
    </div>
  );
}

export function PrimaryButton({
  children,
  onClick,
  disabled,
  type = "button",
  variant = "gold",
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  type?: "button" | "submit";
  variant?: "gold" | "navy" | "ghost" | "danger";
  className?: string;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "press flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl px-5 text-[16px] font-semibold disabled:pointer-events-none disabled:opacity-45",
        variant === "gold" && "gold-btn",
        variant === "navy" && "bg-navy-2 text-white shadow-[0_10px_24px_-12px_rgba(12,22,48,0.8)]",
        variant === "ghost" && "bg-white/10 text-white",
        variant === "danger" && "bg-danger-soft text-destructive",
        className,
      )}
    >
      {children}
    </button>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block px-1 text-[13px] font-medium text-muted-foreground">{label}</span>
      {children}
      {hint ? <span className="mt-1 block px-1 text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  "h-[52px] w-full rounded-2xl border border-white/10 bg-white/[0.07] px-4 text-[16px] text-white outline-none transition placeholder:text-white/40 focus:border-gold focus:ring-4 focus:ring-gold/15";
