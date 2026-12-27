export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gold shadow-[0_6px_20px_-6px_hsl(var(--gold)/0.7)]">
        <span className="font-display text-lg font-bold text-navy">Н</span>
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-navy bg-white" />
      </div>
      <div className="leading-tight">
        <p className="font-display text-[15px] font-semibold text-white">Нур Доставка</p>
        {!compact && <p className="text-xs text-white/50">Панель администратора</p>}
        {compact && <p className="text-[11px] text-gold/80">Админ</p>}
      </div>
    </div>
  );
}
