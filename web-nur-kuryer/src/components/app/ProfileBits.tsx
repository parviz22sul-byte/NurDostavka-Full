import { type ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function ProfileHeader({ name, subtitle, badge }: { name: string; subtitle: string; badge?: ReactNode }) {
  return (
    <div className="night safe-top rounded-b-[2rem] px-5 pb-8 pt-8 text-center text-white">
      <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-[#38bdf8] to-[#0284c7] font-display text-3xl font-semibold text-white shadow-lg">
        {name.slice(0, 1).toUpperCase()}
      </div>
      <h1 className="mt-3 font-display text-xl font-semibold">{name}</h1>
      <p className="mt-0.5 text-white/60">{subtitle}</p>
      {badge ? <div className="mt-3 flex justify-center">{badge}</div> : null}
    </div>
  );
}

export function MenuGroup({ children }: { children: ReactNode }) {
  return <div className="card-soft divide-y divide-border/70 overflow-hidden">{children}</div>;
}

export function MenuRow({
  icon: Icon,
  label,
  value,
  onClick,
  href,
  danger,
}: {
  icon: LucideIcon;
  label: string;
  value?: string;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
}) {
  const inner = (
    <>
      <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", danger ? "bg-danger-soft" : "bg-secondary")}>
        <Icon className={cn("h-[18px] w-[18px]", danger ? "text-destructive" : "text-navy")} />
      </span>
      <span className={cn("flex-1 text-left text-[15px] font-medium", danger && "text-destructive")}>{label}</span>
      {value ? <span className="max-w-[45%] truncate text-sm text-muted-foreground">{value}</span> : null}
      {onClick || href ? <ChevronRight className="h-4 w-4 text-muted-foreground" /> : null}
    </>
  );
  const cls = "press flex w-full items-center gap-3 px-4 py-3";
  if (href) {
    return (
      <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={cls}>
        {inner}
      </a>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {inner}
      </button>
    );
  }
  return <div className={cls}>{inner}</div>;
}
