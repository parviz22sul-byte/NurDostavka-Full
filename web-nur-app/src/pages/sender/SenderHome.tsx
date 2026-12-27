import { useMemo } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Instagram, Package, Plus, PackageSearch, Send } from "lucide-react";
import { Empty, OfflineBanner, Screen, SectionTitle } from "@/components/app/Shell";
import { MultiOrderCard, OrderCard } from "@/components/app/OrderBits";
import { InstallHint } from "@/components/app/InstallHint";
import { useMultiOrders, useNow, useOrderSettings, useOrders, useSocialLinks } from "@/lib/useCloud";
import { isActive } from "@/lib/format";
import { useSender } from "./SenderLayout";

export default function SenderHome() {
  const { user } = useSender();
  const orders = useOrders();
  const settings = useOrderSettings();
  const links = useSocialLinks();
  const now = useNow();

  const active = useMemo(() => orders.filter((o) => o.senderId === user.id && isActive(o)), [orders, user.id]);
  const multiOrders = useMultiOrders();
  const myMultis = useMemo(
    () => multiOrders.filter((m) => m.senderId === user.id).sort((a, b) => b.createdAt - a.createdAt),
    [multiOrders, user.id],
  );
  const subsOf = useMemo(() => new Map(orders.map((o) => [o.id, o])), [orders]);
  const firstName = user.name.split(" ")[0];
  const hour = new Date(now).getHours();
  const greet = hour < 5 ? "Доброй ночи" : hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";

  return (
    <>
      <header className="night safe-top relative overflow-hidden rounded-b-[2rem] px-5 pb-7 text-white">
        <div className="pointer-events-none absolute -right-16 -top-10 h-56 w-56 rounded-full border border-gold/15" />
        <div className="relative flex items-center gap-2.5 pt-5">
          <span className="flex h-[38px] w-[38px] items-center justify-center rounded-xl bg-gold">
            <Package className="h-5 w-5 text-[#020617]" />
          </span>
          <span className="flex-1 font-display text-[15px] font-semibold">Нур Доставка</span>
        </div>
        <p className="relative mt-6 text-white/60">{greet},</p>
        <h1 className="relative font-display text-[28px] font-semibold leading-tight">{firstName} 👋</h1>

        {/* Золотая hero-карточка с 3D-курьером — как в приложении */}
        <Link
          to="/sender/new"
          className="press relative mt-5 flex min-h-[185px] overflow-hidden rounded-[28px] bg-gradient-to-br from-[#f7c948] via-[#f3ad17] to-[#e09a12] p-[18px] text-white shadow-[0_18px_36px_-16px_rgba(240,170,30,0.85)]"
        >
          <span className="flex w-[52%] flex-col">
            <span className="block text-[20px] font-bold leading-[26px]">Доставим</span>
            <span className="block text-[20px] font-bold leading-[26px]">что угодно</span>
            <span className="block text-[20px] font-bold leading-[26px]">куда угодно</span>
            <span className="mt-auto flex items-center justify-center gap-2 rounded-[14px] bg-[#020617] px-4 py-3.5 text-[16px] font-bold text-white">
              <Plus className="h-5 w-5 text-[#fbd873]" />
              Создать заказ
            </span>
          </span>
          <span className="relative flex w-[48%] items-end justify-center">
            <img
              src="/hero_scooter_courier.png"
              alt=""
              className="h-[160px] w-[175px] translate-y-[18px] object-contain"
            />
          </span>
        </Link>
        {/* Мульти-заказ — полупрозрачная карточка внутри хедера, как в приложении */}
        <Link
          to="/sender/new-multi"
          className="press relative mt-3.5 flex items-center gap-3.5 rounded-[28px] border border-white/15 bg-white/[0.07] px-[18px] py-4 text-white"
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-white/10">
            <Package className="h-[22px] w-[22px] text-gold" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold">У вас несколько заказов в одном месте?</span>
            <span className="mt-1 block text-xs leading-snug text-white/60">
              Объедините 2 или более заказов в один мульти-заказ — курьер заберёт их все одновременно.
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-white/90" />
        </Link>
      </header>
      <OfflineBanner />

      <Screen>
        <div className="mb-4">
          <InstallHint />
        </div>
        {myMultis.length > 0 ? (
          <>
            <SectionTitle>Мои мульти-заказы</SectionTitle>
            <div className="mb-2 space-y-3">
              {myMultis.map((m) => (
                <MultiOrderCard
                  key={m.id}
                  multi={m}
                  subs={m.orderIds.flatMap((oid) => {
                    const o = subsOf.get(oid);
                    return o ? [o] : [];
                  })}
                  to={`/sender/multi/${m.id}`}
                />
              ))}
            </div>
          </>
        ) : null}

        <SectionTitle>Активные заказы</SectionTitle>
        {active.length === 0 ? (
          <Empty icon={PackageSearch} title="Нет активных заказов" text="Создайте заказ — ближайший курьер примет его за пару минут." />
        ) : (
          <div className="space-y-3">
            {active.map((o) => (
              <OrderCard key={o.id} order={o} to={`/sender/order/${o.id}`} settings={settings} now={now} />
            ))}
          </div>
        )}

        {(links.senderInstagram || links.senderTelegram || links.senderWhatsapp) && (
          <>
            <SectionTitle>Мы в соцсетях</SectionTitle>
            <div className="grid grid-cols-3 gap-2.5">
              {links.senderInstagram ? (
                <a href={links.senderInstagram} target="_blank" rel="noreferrer" className="card-soft press flex flex-col items-center gap-1.5 py-3.5 text-xs font-medium">
                  <Instagram className="h-6 w-6 text-[#d62976]" /> Instagram
                </a>
              ) : null}
              {links.senderTelegram ? (
                <a href={links.senderTelegram} target="_blank" rel="noreferrer" className="card-soft press flex flex-col items-center gap-1.5 py-3.5 text-xs font-medium">
                  <Send className="h-6 w-6 text-[#229ED9]" /> Telegram
                </a>
              ) : null}
              {links.senderWhatsapp ? (
                <a href={links.senderWhatsapp} target="_blank" rel="noreferrer" className="card-soft press flex flex-col items-center gap-1.5 py-3.5 text-xs font-medium">
                  <span className="text-xl leading-6">💬</span> WhatsApp
                </a>
              ) : null}
            </div>
          </>
        )}
      </Screen>
    </>
  );
}
