import { useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { MessageCircle, Phone, Star, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Empty, PrimaryButton, Screen, SectionTitle, TopBar, inputClass } from "@/components/app/Shell";
import { RouteBlock, StatusPill, StatusSteps } from "@/components/app/OrderBits";
import { ChatThread } from "@/components/app/ChatThread";
import { cn } from "@/lib/utils";
import { senderCancelOrder, sendOrderChat } from "@/lib/actions";
import {
  HISTORY_LABEL,
  TARIFF_EMOJI,
  TARIFF_LABEL,
  dateTime,
  isActive,
  money,
  orderPrice,
  prettyPhone,
} from "@/lib/format";
import { useOrderChat, useOrderHistory, useOrderSettings, useOrders, useUser } from "@/lib/useCloud";
import { useSender } from "./SenderLayout";

export default function SenderOrder() {
  const { id } = useParams();
  const { user } = useSender();
  const orders = useOrders();
  const settings = useOrderSettings();
  const chat = useOrderChat();
  const history = useOrderHistory();
  const order = orders.find((o) => o.id === id && o.senderId === user.id);
  const courier = useUser(order?.courierId);
  const [tab, setTab] = useState<"info" | "chat">("info");
  const [cancelOpen, setCancelOpen] = useState<boolean>(false);
  const [reason, setReason] = useState<"ADDRESS" | "OTHER">("OTHER");
  const [reasonText, setReasonText] = useState<string>("");

  const messages = useMemo(
    () =>
      chat
        .filter((m) => m.orderId === id)
        .sort((a, b) => a.timestamp - b.timestamp)
        .map((m) => ({ id: m.id, mine: m.fromUserId === user.id, text: m.text, timestamp: m.timestamp, author: m.fromRole === "COURIER" ? "Курьер" : undefined })),
    [chat, id, user.id],
  );
  const events = useMemo(
    () => history.filter((h) => h.orderId === id).sort((a, b) => a.timestamp - b.timestamp),
    [history, id],
  );

  if (!order) {
    return (
      <>
        <TopBar title="Заказ" back="/sender" />
        <Screen>
          <Empty icon={XCircle} title="Заказ не найден" text="Возможно, он ещё загружается или был удалён." />
        </Screen>
      </>
    );
  }

  const canCancel = ["SEARCHING", "FOUND", "GOING"].includes(order.status);
  const hasCourier = Boolean(order.courierId) && order.status !== "SEARCHING";

  return (
    <>
      <TopBar title={order.number} back="/sender" />
      {hasCourier && isActive(order) ? (
        <div className="sticky top-14 z-20 grid grid-cols-2 gap-1 bg-background/90 px-4 pb-2 pt-2 backdrop-blur">
          {(["info", "chat"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cn("press h-10 rounded-xl text-sm font-semibold", tab === t ? "bg-navy text-white" : "bg-secondary")}
            >
              {t === "info" ? "Заказ" : `Чат с курьером${messages.length ? ` · ${messages.length}` : ""}`}
            </button>
          ))}
        </div>
      ) : null}

      {tab === "chat" && hasCourier ? (
        <Screen className="flex flex-col pb-2">
          <ChatThread
            className="flex-1"
            items={messages}
            onSend={(t) => sendOrderChat(user, order.id, t)}
            emptyText="Напишите курьеру — например, уточните подъезд."
          />
        </Screen>
      ) : (
        <Screen className="space-y-4">
          <div className="card-soft p-5 animate-rise">
            <div className="mb-4 flex items-center justify-between">
              <StatusPill status={order.status} />
              <span className="font-display text-xl font-semibold">{money(orderPrice(order, settings))}</span>
            </div>
            {order.status === "CANCELLED" ? (
              <div className="rounded-2xl bg-danger-soft p-4 text-sm text-destructive">
                Заказ отменён{order.cancelReasonText ? `: ${order.cancelReasonText}` : ""}
              </div>
            ) : (
              <StatusSteps status={order.status} />
            )}
          </div>

          {hasCourier && courier ? (
            <div className="card-soft flex items-center gap-3 p-4 animate-rise">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-navy font-display text-lg font-semibold text-gold">
                {courier.name.slice(0, 1)}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{courier.name}</p>
                <p className="flex items-center gap-1 text-sm text-muted-foreground">
                  {TARIFF_EMOJI[(courier.transportType as "WALK") ?? "WALK"]} Курьер ·{" "}
                  <Star className="h-3.5 w-3.5 fill-gold text-gold" /> {(courier.rating ?? 5).toFixed(1)}
                </p>
              </div>
              {isActive(order) ? (
                <>
                  <button
                    type="button"
                    aria-label="Чат"
                    onClick={() => setTab("chat")}
                    className="press flex h-11 w-11 items-center justify-center rounded-full bg-secondary"
                  >
                    <MessageCircle className="h-5 w-5" />
                  </button>
                  <a
                    href={`tel:${courier.phone}`}
                    aria-label="Позвонить"
                    className="press gold-btn flex h-11 w-11 items-center justify-center rounded-full"
                  >
                    <Phone className="h-5 w-5" />
                  </a>
                </>
              ) : null}
            </div>
          ) : null}

          <div className="card-soft p-5 animate-rise">
            <RouteBlock from={order.fromAddress} to={order.toAddress} />
            <dl className="mt-5 space-y-2.5 border-t border-dashed border-border pt-4 text-[15px]">
              <Row k="Посылка" v={order.description} />
              {order.weight ? <Row k="Вес" v={`${order.weight} кг`} /> : null}
              <Row k="Тариф" v={`${TARIFF_EMOJI[order.tariff]} ${TARIFF_LABEL[order.tariff]}`} />
              <Row k="Получатель" v={[order.recipientName, prettyPhone(order.recipientPhone)].filter(Boolean).join(", ")} />
              {order.note ? <Row k="Комментарий" v={order.note} /> : null}
              <Row k="Создан" v={dateTime(order.createdAt)} />
              <Row k="Оплата" v="Наличными курьеру" />
            </dl>
            {order.photoUrl ? (
              <img src={order.photoUrl} alt="Фото посылки" className="mt-4 max-h-56 w-full rounded-2xl object-cover" />
            ) : null}
          </div>

          {events.length > 0 ? (
            <>
              <SectionTitle>История</SectionTitle>
              <div className="card-soft divide-y divide-border/70 px-4">
                {events.map((h) => (
                  <div key={h.id} className="flex items-center justify-between py-3 text-sm">
                    <span>{HISTORY_LABEL[h.actionKey] ?? h.actionKey}</span>
                    <span className="text-muted-foreground">{dateTime(h.timestamp)}</span>
                  </div>
                ))}
              </div>
            </>
          ) : null}

          {canCancel ? (
            cancelOpen ? (
              <div className="card-soft space-y-3 p-4 animate-rise">
                <p className="font-semibold">Причина отмены</p>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      ["ADDRESS", "Неверный адрес"],
                      ["OTHER", "Другое"],
                    ] as const
                  ).map(([k, l]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setReason(k)}
                      className={cn("press h-11 rounded-xl border-2 text-sm font-medium", reason === k ? "border-gold bg-gold-soft" : "border-border")}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <input value={reasonText} onChange={(e) => setReasonText(e.target.value)} placeholder="Комментарий (необязательно)" className={inputClass} />
                <div className="grid grid-cols-2 gap-2">
                  <PrimaryButton variant="ghost" onClick={() => setCancelOpen(false)}>Назад</PrimaryButton>
                  <PrimaryButton
                    variant="danger"
                    onClick={() => {
                      senderCancelOrder(user, order, reason, reasonText || (reason === "ADDRESS" ? "Неверный адрес" : "Отменён отправителем"));
                      setCancelOpen(false);
                      toast("Заказ отменён");
                    }}
                  >
                    Отменить
                  </PrimaryButton>
                </div>
              </div>
            ) : (
              <PrimaryButton variant="danger" onClick={() => setCancelOpen(true)}>
                <XCircle className="h-5 w-5" /> Отменить заказ
              </PrimaryButton>
            )
          ) : null}
        </Screen>
      )}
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
