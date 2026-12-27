import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Loader2, MapPinned, MessageCircle, Phone, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Empty, PrimaryButton, Screen, TopBar } from "@/components/app/Shell";
import { RouteBlock, StatusPill } from "@/components/app/OrderBits";
import { ChatThread } from "@/components/app/ChatThread";
import { cn } from "@/lib/utils";
import { NEXT_STAGE_LABEL, advanceStage, courierCancelOrder, sendOrderChat, takeBlocker, takeOrder } from "@/lib/actions";
import { TARIFF_EMOJI, TARIFF_LABEL, dateTime, isActive, money, orderPrice, prettyPhone } from "@/lib/format";
import { useOrderChat, useOrderSettings, useOrders } from "@/lib/useCloud";
import { useCourier } from "./CourierLayout";

const mapLink = (addr: string): string => `https://yandex.ru/maps/?text=${encodeURIComponent(`Душанбе, ${addr}`)}`;

export default function CourierOrder() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useCourier();
  const orders = useOrders();
  const settings = useOrderSettings();
  const chat = useOrderChat();
  const order = orders.find((o) => o.id === id);
  const [tab, setTab] = useState<"info" | "chat">("info");
  const [busy, setBusy] = useState<boolean>(false);
  const [confirmCancel, setConfirmCancel] = useState<boolean>(false);

  const messages = useMemo(
    () =>
      chat
        .filter((m) => m.orderId === id)
        .sort((a, b) => a.timestamp - b.timestamp)
        .map((m) => ({ id: m.id, mine: m.fromUserId === user.id, text: m.text, timestamp: m.timestamp, author: m.fromRole === "SENDER" ? "Отправитель" : undefined })),
    [chat, id, user.id],
  );

  if (!order) {
    return (
      <>
        <TopBar title="Заказ" back="/courier" />
        <Screen>
          <Empty icon={XCircle} title="Заказ не найден" text="Возможно, его отменили." />
        </Screen>
      </>
    );
  }

  const mine = order.courierId === user.id;
  const takenByOther = order.status !== "SEARCHING" && !mine;
  const working = mine && isActive(order);
  const blocker = takeBlocker(user);

  const take = async () => {
    setBusy(true);
    const err = await takeOrder(user, order.id);
    setBusy(false);
    if (err) toast.error(err);
    else toast.success("Заказ ваш! Езжайте за посылкой.");
  };

  const advance = () => {
    const wasLast = order.status === "IN_TRANSIT";
    if (advanceStage(user, order)) {
      if (wasLast) {
        toast.success(`Заказ завершён · комиссия ${money(settings.commission)}`);
        navigate("/courier/active", { replace: true });
      }
    }
  };

  return (
    <>
      <TopBar title={order.number} back={mine ? "/courier/active" : "/courier"} />
      {working ? (
        <div className="sticky top-14 z-20 grid grid-cols-2 gap-1 bg-background/90 px-4 pb-2 pt-2 backdrop-blur">
          {(["info", "chat"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn("press h-10 rounded-xl text-sm font-semibold", tab === t ? "bg-navy text-white" : "bg-secondary")}
            >
              {t === "info" ? "Заказ" : `Чат с отправителем${messages.length ? ` · ${messages.length}` : ""}`}
            </button>
          ))}
        </div>
      ) : null}

      {tab === "chat" && working ? (
        <Screen className="flex flex-col pb-2">
          <ChatThread className="flex-1" items={messages} onSend={(t) => sendOrderChat(user, order.id, t)} emptyText="Напишите отправителю" />
        </Screen>
      ) : (
        <Screen className="space-y-4 pb-32">
          <div className="card-soft p-5 animate-rise">
            <div className="mb-4 flex items-center justify-between">
              <StatusPill status={order.status} />
              <span className="font-display text-2xl font-semibold">{money(orderPrice(order, settings))}</span>
            </div>
            <RouteBlock from={order.fromAddress} to={order.toAddress} />
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a href={mapLink(order.fromAddress)} target="_blank" rel="noreferrer" className="press flex h-10 items-center justify-center gap-1.5 rounded-xl bg-secondary text-sm font-medium">
                <MapPinned className="h-4 w-4" /> Откуда
              </a>
              <a href={mapLink(order.toAddress)} target="_blank" rel="noreferrer" className="press flex h-10 items-center justify-center gap-1.5 rounded-xl bg-secondary text-sm font-medium">
                <MapPinned className="h-4 w-4" /> Куда
              </a>
            </div>
          </div>

          <div className="card-soft p-5 animate-rise">
            <dl className="space-y-2.5 text-[15px]">
              <Row k="Посылка" v={order.description} />
              {order.weight ? <Row k="Вес" v={`${order.weight} кг`} /> : null}
              <Row k="Тариф" v={`${TARIFF_EMOJI[order.tariff]} ${TARIFF_LABEL[order.tariff]}`} />
              <Row k="Оплата" v="Наличными" />
              {order.note ? <Row k="Комментарий" v={order.note} /> : null}
              <Row k="Создан" v={dateTime(order.createdAt)} />
            </dl>
            {order.photoUrl ? <img src={order.photoUrl} alt="Фото посылки" className="mt-4 max-h-56 w-full rounded-2xl object-cover" /> : null}
          </div>

          {mine ? (
            <div className="card-soft divide-y divide-border/70 animate-rise">
              <ContactRow label="Отправитель" name={order.senderName} phone={order.senderPhone} />
              <ContactRow label="Получатель" name={order.recipientName || "—"} phone={order.recipientPhone} />
            </div>
          ) : null}

          {working ? (
            confirmCancel ? (
              <div className="card-soft space-y-3 p-4">
                <p className="text-sm">
                  Отменить заказ? <b>2 отмены за день</b> — автоматическая блокировка на сутки.
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <PrimaryButton variant="ghost" onClick={() => setConfirmCancel(false)}>Нет</PrimaryButton>
                  <PrimaryButton
                    variant="danger"
                    onClick={() => {
                      courierCancelOrder(user, order);
                      toast("Заказ отменён");
                      navigate("/courier", { replace: true });
                    }}
                  >
                    Отменить
                  </PrimaryButton>
                </div>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmCancel(true)} className="w-full py-2 text-sm font-medium text-destructive">
                Отказаться от заказа
              </button>
            )
          ) : null}
        </Screen>
      )}

      {tab === "info" ? (
        <div className="safe-bottom fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[480px] border-t border-border/70 bg-background/90 px-4 pb-3 pt-3 backdrop-blur-xl">
          {order.status === "SEARCHING" ? (
            <>
              {blocker ? <p className="mb-2 text-center text-sm text-warning">{blocker}</p> : null}
              <PrimaryButton disabled={busy || Boolean(blocker)} onClick={() => void take()}>
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : `Взять заказ · ${money(orderPrice(order, settings))}`}
              </PrimaryButton>
            </>
          ) : working && NEXT_STAGE_LABEL[order.status] ? (
            <PrimaryButton variant={order.status === "IN_TRANSIT" ? "navy" : "gold"} onClick={advance}>
              {NEXT_STAGE_LABEL[order.status]}
            </PrimaryButton>
          ) : takenByOther ? (
            <p className="py-3 text-center text-sm text-muted-foreground">Этот заказ уже взял другой курьер</p>
          ) : (
            <PrimaryButton variant="ghost" onClick={() => navigate(-1)}>Назад</PrimaryButton>
          )}
          {working ? (
            <button type="button" onClick={() => setTab("chat")} className="mt-2 flex w-full items-center justify-center gap-1.5 py-1 text-sm font-medium text-[#38bdf8]">
              <MessageCircle className="h-4 w-4" /> Чат с отправителем
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex gap-3">
      <dt className="w-28 shrink-0 text-muted-foreground">{k}</dt>
      <dd className="min-w-0 flex-1 break-words font-medium">{v}</dd>
    </div>
  );
}

function ContactRow({ label, name, phone }: { label: string; name: string; phone: string }) {
  return (
    <div className="flex items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate font-semibold">{name}</p>
        <p className="text-sm text-muted-foreground">{prettyPhone(phone)}</p>
      </div>
      {phone ? (
        <a href={`tel:${phone}`} aria-label={`Позвонить: ${label}`} className="press gold-btn flex h-11 w-11 items-center justify-center rounded-full">
          <Phone className="h-5 w-5" />
        </a>
      ) : null}
    </div>
  );
}
