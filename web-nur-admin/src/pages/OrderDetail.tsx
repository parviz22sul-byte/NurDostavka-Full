import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Ban, Layers, MapPin, Navigation, Pencil, RotateCcw, Trash2, Undo2, UserCheck } from "lucide-react";
import { useAdmin } from "@/lib/AdminStore";
import { HISTORY_LABEL, isBlocked, money, orderPrice, tariffLabel, transportEmoji, when } from "@/lib/format";
import { Avatar, Empty, Field, Pill, StatusPill } from "@/components/admin/Bits";
import { ActionDialog, Btn } from "@/components/admin/ActionDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type DialogKind = null | "cancel" | "edit" | "return" | "delete" | "restore";

export default function OrderDetail() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const { orders, history, couriers, multiOrders, run, orderSettings } = useAdmin();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const [assignOpen, setAssignOpen] = useState<boolean>(false);

  const order = orders.find((o) => o.id === id);
  const timeline = useMemo(() => history.filter((h) => h.orderId === id).reverse(), [history, id]);
  const multi = order?.multiOrderId ? multiOrders.find((m) => m.id === order.multiOrderId) : undefined;

  if (!order) {
    return (
      <div className="panel">
        <Empty icon={<MapPin className="h-6 w-6" />} title="Заказ не найден" text="Возможно, он ещё загружается" />
      </div>
    );
  }

  const canCancel = !order.deleted && !["CANCELLED", "DELIVERED", "COMPLETED"].includes(order.status);
  const hasCourier = !!order.courierId && canCancel;

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => nav(-1)}
        className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-navy"
      >
        <ArrowLeft className="h-4 w-4" /> Назад
      </button>

      <div className="panel overflow-hidden animate-rise">
        <div className="navy-grain flex flex-wrap items-center justify-between gap-3 px-5 py-5 text-white md:px-6">
          <div>
            <p className="text-sm text-white/60">Заказ</p>
            <p className="num font-display text-2xl font-semibold">№{order.number}</p>
          </div>
          <div className="text-right">
            <p className="num font-display text-2xl font-semibold text-gold">{money(orderPrice(order, orderSettings))}</p>
            <p className="text-sm text-white/60">
              {order.courierId
                ? `${tariffLabel(order.tariff)} · ${order.paymentMethod === "CARD" ? "картой" : "наличными"}`
                : "Цена определится, когда курьер возьмёт заказ"}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 md:px-6">
          <StatusPill status={order.status} />
          {order.deleted && <Pill tone="red">Удалён</Pill>}
          {multi && (
            <Pill tone="gold">
              <Layers className="h-3 w-3" /> Мульти-заказ {multi.number} · {multi.orderIds.length} шт.
            </Pill>
          )}
          <span className="text-sm text-muted-foreground">создан {when(order.createdAt)}</span>
        </div>
        <div className="flex flex-wrap gap-2 border-t px-5 py-4 md:px-6">
          {canCancel && (
            <Btn variant="gold" icon={<UserCheck className="h-4 w-4" />} onClick={() => setAssignOpen(true)}>
              {order.courierId ? "Сменить курьера" : "Назначить курьера"}
            </Btn>
          )}
          {hasCourier && (
            <Btn icon={<Undo2 className="h-4 w-4" />} onClick={() => setDialog("return")}>
              Вернуть в поиск
            </Btn>
          )}
          {!order.deleted && (
            <Btn icon={<Pencil className="h-4 w-4" />} onClick={() => setDialog("edit")}>
              Изменить
            </Btn>
          )}
          {canCancel && (
            <Btn variant="danger" icon={<Ban className="h-4 w-4" />} onClick={() => setDialog("cancel")}>
              Отменить
            </Btn>
          )}
          {order.deleted ? (
            <Btn icon={<RotateCcw className="h-4 w-4" />} onClick={() => setDialog("restore")}>
              Восстановить
            </Btn>
          ) : (
            <Btn variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setDialog("delete")}>
              Удалить
            </Btn>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <section className="panel p-5 md:p-6">
            <div className="relative space-y-5 pl-8">
              <span className="absolute bottom-3 left-[11px] top-3 w-0.5 bg-gradient-to-b from-gold to-navy" />
              <div className="relative">
                <span className="absolute -left-8 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-gold">
                  <MapPin className="h-3.5 w-3.5 text-navy" />
                </span>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Откуда</p>
                <p className="font-medium text-navy">{order.fromAddress}</p>
              </div>
              <div className="relative">
                <span className="absolute -left-8 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-navy">
                  <Navigation className="h-3.5 w-3.5 text-gold" />
                </span>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Куда</p>
                <p className="font-medium text-navy">{order.toAddress}</p>
              </div>
            </div>
          </section>

          <section className="panel px-5 py-3 md:px-6">
            <Field label="Отправитель">{order.senderName}</Field>
            <Field label="Телефон отправителя">
              <a className="num hover:underline" href={`tel:${order.senderPhone}`}>
                {order.senderPhone}
              </a>
            </Field>
            <Field label="Получатель">{order.recipientName || "—"}</Field>
            <Field label="Телефон получателя">
              {order.recipientPhone ? (
                <a className="num hover:underline" href={`tel:${order.recipientPhone}`}>
                  {order.recipientPhone}
                </a>
              ) : (
                "—"
              )}
            </Field>
            <Field label="Что везём">{order.description || "—"}</Field>
            {order.weight && <Field label="Вес">{order.weight}</Field>}
            {order.note && <Field label="Комментарий">{order.note}</Field>}
            {order.status === "CANCELLED" && <Field label="Причина отмены">{order.cancelReasonText || "—"}</Field>}
          </section>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <section className="panel p-5">
            <p className="mb-3 text-xs uppercase tracking-wide text-muted-foreground">Курьер</p>
            {order.courierId ? (
              <Link to={`/couriers/${order.courierId}`} className="flex items-center gap-3 rounded-xl p-1 hover:bg-muted/50">
                <Avatar name={order.courierName ?? ""} size={44} />
                <div>
                  <p className="font-semibold text-navy">{order.courierName}</p>
                  <p className="text-xs text-muted-foreground">взял {when(order.takenAt)}</p>
                </div>
              </Link>
            ) : (
              <p className="text-sm text-muted-foreground">Курьер ещё не назначен</p>
            )}
          </section>

          <section className="panel p-5">
            <p className="mb-4 text-xs uppercase tracking-wide text-muted-foreground">История</p>
            {timeline.length === 0 ? (
              <p className="text-sm text-muted-foreground">Пока пусто</p>
            ) : (
              <ol className="space-y-4">
                {timeline.map((h, i) => (
                  <li key={h.id} className="flex gap-3">
                    <span className={cn("mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full", i === 0 ? "bg-gold" : "bg-border")} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-navy">{HISTORY_LABEL[h.actionKey] ?? h.actionKey}</p>
                      {h.details && <p className="text-sm text-muted-foreground">{h.details}</p>}
                      <p className="text-xs text-muted-foreground">
                        {when(h.timestamp)}
                        {h.actorName ? ` · ${h.actorName}` : ""}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <AssignDialog
        open={assignOpen}
        onOpenChange={setAssignOpen}
        currentId={order.courierId ?? undefined}
        couriers={couriers.filter((c) => c.verification === "APPROVED" && !isBlocked(c))}
        onPick={(courierId) => run("assign_courier", { orderId: order.id, courierId }, "Курьер назначен")}
      />

      <ActionDialog
        open={dialog === "cancel"}
        onOpenChange={(v) => !v && setDialog(null)}
        title={`Отменить заказ №${order.number}?`}
        description="Отправитель и курьер получат уведомление."
        fields={[{ key: "reason", label: "Причина", placeholder: "Например: отправитель попросил", multiline: true, required: true }]}
        confirmLabel="Отменить заказ"
        danger
        onConfirm={(v) => run("cancel_order", { orderId: order.id, reasonText: v.reason }, "Заказ отменён")}
      />
      <ActionDialog
        open={dialog === "return"}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Вернуть заказ в поиск?"
        description="Курьер будет снят, заказ снова увидят все курьеры."
        confirmLabel="Вернуть"
        onConfirm={() => run("return_to_available", { orderId: order.id }, "Заказ снова в поиске")}
      />
      <ActionDialog
        open={dialog === "delete"}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Удалить заказ?"
        description="Заказ скроется из приложений. Его можно восстановить в фильтре «Удалённые»."
        confirmLabel="Удалить"
        danger
        onConfirm={async () => {
          const ok = await run("delete_order", { orderId: order.id }, "Заказ удалён");
          return ok;
        }}
      />
      <ActionDialog
        open={dialog === "restore"}
        onOpenChange={(v) => !v && setDialog(null)}
        title="Восстановить заказ?"
        confirmLabel="Восстановить"
        onConfirm={() => run("restore_order", { orderId: order.id }, "Заказ восстановлен")}
      />
      <ActionDialog
        open={dialog === "edit"}
        onOpenChange={(v) => !v && setDialog(null)}
        title={`Изменить заказ №${order.number}`}
        fields={[
          { key: "fromAddress", label: "Откуда", initial: order.fromAddress, required: true },
          { key: "toAddress", label: "Куда", initial: order.toAddress, required: true },
          { key: "recipientName", label: "Имя получателя", initial: order.recipientName ?? "" },
          { key: "recipientPhone", label: "Телефон получателя", initial: order.recipientPhone ?? "" },
          { key: "description", label: "Что везём", initial: order.description ?? "" },
          { key: "price", label: "Цена заказа — любая сумма (сомони)", type: "number", initial: String(orderPrice(order, orderSettings)) },
          { key: "note", label: "Комментарий", initial: order.note ?? "", multiline: true },
        ]}
        confirmLabel="Сохранить"
        onConfirm={(v) =>
          run(
            "edit_order",
            {
              orderId: order.id,
              fromAddress: v.fromAddress.trim(),
              toAddress: v.toAddress.trim(),
              recipientName: v.recipientName.trim(),
              recipientPhone: v.recipientPhone.trim(),
              description: v.description.trim(),
              note: v.note.trim(),
              price: Number(v.price) || 0,
            },
            "Заказ изменён",
          )
        }
      />
    </div>
  );
}

function AssignDialog({
  open,
  onOpenChange,
  couriers,
  currentId,
  onPick,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  couriers: { id: string; name: string; phone: string; online?: boolean; transportType?: string | null }[];
  currentId?: string;
  onPick: (id: string) => Promise<boolean>;
}) {
  const [q, setQ] = useState<string>("");
  const [busyId, setBusyId] = useState<string>("");
  const list = couriers
    .filter((c) => !q.trim() || `${c.name} ${c.phone}`.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => Number(!!b.online) - Number(!!a.online));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-hidden rounded-2xl p-0 sm:max-w-md">
        <DialogHeader className="px-5 pt-5">
          <DialogTitle className="font-display text-lg text-navy">Выберите курьера</DialogTitle>
        </DialogHeader>
        <div className="px-5">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Поиск по имени или номеру"
            className="h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20"
          />
        </div>
        <ul className="max-h-[55vh] divide-y overflow-y-auto pb-3">
          {list.length === 0 && (
            <li className="px-5 py-10 text-center text-sm text-muted-foreground">Нет подтверждённых курьеров</li>
          )}
          {list.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                disabled={!!busyId || c.id === currentId}
                onClick={async () => {
                  setBusyId(c.id);
                  const ok = await onPick(c.id);
                  setBusyId("");
                  if (ok) onOpenChange(false);
                }}
                className="flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-muted/50 disabled:opacity-50"
              >
                <Avatar name={c.name} online={!!c.online} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-navy">{c.name}</p>
                  <p className="num text-xs text-muted-foreground">
                    {c.phone} · {c.online ? "онлайн" : "не в сети"}
                  </p>
                </div>
                <span>{transportEmoji(c.transportType)}</span>
                {c.id === currentId && <Pill tone="gray">текущий</Pill>}
              </button>
            </li>
          ))}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
