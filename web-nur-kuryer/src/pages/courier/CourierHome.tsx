import { useEffect, useMemo, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AlertTriangle, ChevronRight, MessageCircle, PackageSearch, Power } from "lucide-react";
import { toast } from "sonner";
import { OfflineBanner, Screen, SectionTitle } from "@/components/app/Shell";
import { RouteBlock, StatusPill } from "@/components/app/OrderBits";
import { cn } from "@/lib/utils";
import { markOnline, takeBlocker } from "@/lib/actions";
import { isActive, money, prettyPhone } from "@/lib/format";
import { useMultiOrders, useNow, useOrders, useSocialLinks } from "@/lib/useCloud";
import { useCourier } from "./CourierLayout";

const VERIFICATION_CHIP: Record<string, { label: string; class: string }> = {
  APPROVED: { label: "Верификация пройдена", class: "bg-success-soft text-success" },
  PENDING: { label: "На проверке", class: "bg-warning-soft text-warning" },
  REJECTED: { label: "Отклонена", class: "bg-danger-soft text-destructive" },
  NOT_STARTED: { label: "Нужна верификация", class: "bg-warning-soft text-warning" },
};

/** Главная курьера — как в приложении: шапка с именем, текущий заказ, синий блок статуса, соцсети. */
export default function CourierHome() {
  const { user } = useCourier();
  const orders = useOrders();
  const now = useNow();
  const navigate = useNavigate();
  const links = useSocialLinks();
  const mine = useMemo(() => orders.filter((o) => o.courierId === user.id && isActive(o)), [orders, user.id]);
  const currentOrder = mine[0];
  const balance = (user.balance ?? 0) - (user.debt ?? 0);
  const blocker = takeBlocker(user);
  const online = Boolean(user.online);

  // Gentle chime + toast when a brand-new order appears while the page is open.
  const availableCount = useMemo(() => orders.filter((o) => o.status === "SEARCHING" && !o.multiOrderId).length, [orders]);
  const seen = useRef<number | null>(null);
  useEffect(() => {
    const prev = seen.current;
    seen.current = availableCount;
    if (prev !== null && availableCount - prev > 0 && online) {
      toast("🔔 Новый заказ!", { description: "Откройте вкладку «Заказы»" });
      try {
        navigator.vibrate?.(200);
      } catch {
        // not supported on iOS
      }
    }
  }, [availableCount, online]);

  const chip = VERIFICATION_CHIP[user.verification ?? "NOT_STARTED"];

  return (
    <>
      {/* Шапка как в приложении: имя, телефон, чип верификации, переключатель линии */}
      <header className="safe-top px-5 pb-2 pt-6 text-white">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-[22px] font-extrabold leading-tight">{user.name}</h1>
            <p className="mt-0.5 text-sm text-[#cbd5e1]/80">{prettyPhone(user.phone)}</p>
            <span className={cn("mt-2 inline-flex rounded-full px-2.5 py-1 text-[12px] font-semibold", chip.class)}>
              {chip.label}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              markOnline(user, !online);
              toast(online ? "Вы на перерыве" : "Вы на линии — ждём заказы");
            }}
            className={cn(
              "press flex h-11 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors",
              online ? "bg-success text-white" : "bg-white/10 text-white/80",
            )}
          >
            <Power className="h-4 w-4" />
            {online ? "На линии" : "Не на линии"}
          </button>
        </div>
      </header>
      <OfflineBanner />

      <Screen>
        {blocker ? (
          <div className="mb-4 flex gap-3 rounded-2xl bg-warning-soft p-4 text-sm animate-rise">
            <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
            <div>
              <p className="font-semibold text-warning">{blocker}</p>
              {user.isBlocked && user.blockReason ? <p className="mt-1 text-[#0f172a]">{user.blockReason}</p> : null}
            </div>
          </div>
        ) : null}

        {/* Текущий заказ — белая карточка с чатом и открытием, как в приложении */}
        {currentOrder ? (
          <div className="card-soft mb-4 p-5 animate-rise">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <p className="text-[12px] text-[#64748b]">Текущий заказ</p>
                <p className="font-display text-[16px] font-bold">{currentOrder.number}</p>
              </div>
              <StatusPill status={currentOrder.status} />
            </div>
            <RouteBlock from={currentOrder.fromAddress} to={currentOrder.toAddress} compact />
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => navigate(`/courier/order/${currentOrder.id}?chat=1`)}
                className="press gold-btn flex h-[48px] w-full items-center justify-center gap-2 rounded-2xl text-[16px] font-semibold"
              >
                <MessageCircle className="h-5 w-5" /> Чат
              </button>
              <button
                type="button"
                onClick={() => navigate(`/courier/order/${currentOrder.id}`)}
                className="press flex h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-navy-2 text-[16px] font-semibold text-white"
              >
                Открыть заказ
              </button>
            </div>
            {mine.length > 1 ? (
              <Link to="/courier/orders" className="press mt-3 flex items-center justify-center gap-1 text-sm font-medium text-[#38bdf8]">
                Ещё заказов в работе: {mine.length - 1} <ChevronRight className="h-4 w-4" />
              </Link>
            ) : null}
          </div>
        ) : null}

        {/* Блок статуса — синий градиент с балансом, как в приложении */}
        <div className="relative mt-2 overflow-hidden rounded-[28px] bg-gradient-to-b from-[#0ea5e9] to-[#0369a1] p-6 text-white shadow-[0_20px_44px_-20px_rgba(2,132,199,0.9)]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className={cn("h-2.5 w-2.5 rounded-full", online ? "animate-pulse bg-[#4ade80]" : "bg-white/50")} />
              <span className="text-[16px] font-bold">{online ? "Вы на линии" : "Вы не на линии"}</span>
            </div>
          </div>
          <div className="mt-5">
            <Link to="/courier/wallet" className="press block rounded-[18px] bg-white/15 p-4">
              <span className="block text-[12px] text-white/75">Баланс</span>
              <span className={cn("block font-display text-[18px] font-extrabold", balance < 0 ? "text-red-100" : "text-white")}>
                {money(balance)} сомони
              </span>
              {balance < 0 ? <span className="mt-1 block text-xs text-white/80">Есть задолженность — пополните кошелёк</span> : null}
            </Link>
          </div>
        </div>

        {(links.courierInstagram || links.courierTelegram || links.courierWhatsapp) ? (
          <>
            <SectionTitle>Мы в соцсетях</SectionTitle>
            <div className="grid grid-cols-3 gap-2.5">
              {links.courierInstagram ? (
                <a href={links.courierInstagram} target="_blank" rel="noreferrer" className="card-soft press flex flex-col items-center gap-1.5 py-3.5 text-xs font-medium">
                  <span className="text-xl leading-6">📸</span> Instagram
                </a>
              ) : null}
              {links.courierTelegram ? (
                <a href={links.courierTelegram} target="_blank" rel="noreferrer" className="card-soft press flex flex-col items-center gap-1.5 py-3.5 text-xs font-medium">
                  <span className="text-xl leading-6">✈️</span> Telegram
                </a>
              ) : null}
              {links.courierWhatsapp ? (
                <a href={links.courierWhatsapp} target="_blank" rel="noreferrer" className="card-soft press flex flex-col items-center gap-1.5 py-3.5 text-xs font-medium">
                  <span className="text-xl leading-6">💬</span> WhatsApp
                </a>
              ) : null}
            </div>
          </>
        ) : null}

        {/* Ссылка на доступные заказы — список переехал во вкладку «Заказы», как в приложении */}
        <Link to="/courier/orders" className="press mt-6 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.06] p-4 text-white">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0ea5e9]/20">
            <PackageSearch className="h-5 w-5 text-[#38bdf8]" />
          </span>
          <span className="flex-1 font-semibold">Доступные заказы</span>
          {availableCount > 0 ? (
            <span className="rounded-full bg-[#0ea5e9] px-2 py-0.5 text-xs font-bold text-white">{availableCount}</span>
          ) : null}
          <ChevronRight className="h-5 w-5 text-white/60" />
        </Link>
      </Screen>
    </>
  );
}
