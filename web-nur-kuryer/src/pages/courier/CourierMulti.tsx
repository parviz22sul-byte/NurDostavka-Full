import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertTriangle, MapPin, Phone } from "lucide-react";
import { toast } from "sonner";
import { Empty, PrimaryButton, Screen, SectionTitle, TopBar } from "@/components/app/Shell";
import { StatusPill } from "@/components/app/OrderBits";
import { takeBlocker, takeMultiOrder } from "@/lib/actions";
import { money, prettyPhone } from "@/lib/format";
import { useMultiOrders, useOrders, useUser } from "@/lib/useCloud";
import { useCourier } from "./CourierLayout";

/** Courier view of a multi-order: shared pickup point and every delivery address. */
export default function CourierMulti() {
  const { id } = useParams<{ id: string }>();
  const { user } = useCourier();
  const navigate = useNavigate();
  const multis = useMultiOrders();
  const orders = useOrders();
  const freshUser = useUser(user.id);
  const [busy, setBusy] = useState<boolean>(false);

  const multi = useMemo(() => multis.find((m) => m.id === id), [multis, id]);
  const subs = useMemo(
    () => orders.filter((o) => o.multiOrderId === id).sort((a, b) => a.createdAt - b.createdAt),
    [orders, id],
  );

  if (!multi) {
    return (
      <>
        <TopBar title="Мульти-заказ" back="/courier" />
        <Screen>
          <Empty icon={MapPin} title="Заказ не найден" text="Возможно, страница устарела — вернитесь назад." />
        </Screen>
      </>
    );
  }

  const done = subs.filter((o) => o.status === "COMPLETED").length;
  const take = async () => {
    if (busy) return;
    setBusy(true);
    const err = await takeMultiOrder(freshUser ?? user, multi.id);
    if (err) {
      toast.error(err);
      setBusy(false);
    } else {
      toast.success(`Заказ ${multi.number} ваш — заберите все посылки с точки`);
      navigate("/courier/active", { replace: true });
    }
  };

  return (
    <>
      <TopBar title={multi.number} back="/courier" />
      <Screen className="space-y-4">
        <div className="card-soft flex items-center justify-between p-4">
          <div>
            <p className="text-sm text-muted-foreground">{subs.length} доставок с одной точки</p>
            <p className="font-display text-xl font-semibold">{money(subs.length * multi.pricePerOrder)}</p>
            <p className="text-xs text-muted-foreground">{money(multi.pricePerOrder)} за доставку</p>
          </div>
          {multi.status !== "SEARCHING" ? (
            <div className="text-right">
              <StatusPill status={multi.status === "COMPLETED" ? "COMPLETED" : "IN_TRANSIT"} />
              <p className="mt-1 text-xs text-muted-foreground">{done}/{subs.length} доставлено</p>
            </div>
          ) : null}
        </div>

        {takeBlocker(freshUser ?? user) ? (
          <div className="flex gap-3 rounded-2xl bg-warning-soft p-4 text-sm animate-rise">
            <AlertTriangle className="h-5 w-5 shrink-0 text-warning" />
            <p className="font-semibold text-warning">{takeBlocker(freshUser ?? user)}</p>
          </div>
        ) : null}

        <div>
          <SectionTitle>Точка забора</SectionTitle>
          <div className="card-soft space-y-2 p-4">
            <p className="flex items-start gap-2.5 font-medium leading-snug">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" /> {multi.fromAddress}
            </p>
            <p className="flex items-center gap-2.5 text-sm text-muted-foreground">
              <Phone className="h-4 w-4 shrink-0" />
              <a href={`tel:${multi.senderPhone}`} className="underline-offset-2 hover:underline">
                {multi.senderName} · {prettyPhone(multi.senderPhone)}
              </a>
            </p>
          </div>
        </div>

        <div>
          <SectionTitle>Доставки</SectionTitle>
          <div className="space-y-3">
            {subs.map((o, i) => (
              <div key={o.id} className="card-soft space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold">Доставка {i + 1}</p>
                  <StatusPill status={o.status} />
                </div>
                <p className="flex items-start gap-2.5 text-[15px] leading-snug">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" /> {o.toAddress}
                </p>
                {o.recipientPhone ? (
                  <p className="flex items-center gap-2.5 text-sm text-muted-foreground">
                    <Phone className="h-4 w-4 shrink-0" />
                    <a href={`tel:${o.recipientPhone}`} className="underline-offset-2 hover:underline">
                      {prettyPhone(o.recipientPhone)}
                    </a>
                  </p>
                ) : null}
                {o.description ? <p className="text-sm text-muted-foreground">Что везём: {o.description}</p> : null}
                {o.note ? <p className="text-sm text-muted-foreground">Комментарий: {o.note}</p> : null}
              </div>
            ))}
          </div>
        </div>

        {multi.status === "SEARCHING" ? (
          <PrimaryButton onClick={take} disabled={busy}>
            Взять весь заказ — {money(subs.length * multi.pricePerOrder)}
          </PrimaryButton>
        ) : (
          <p className="text-center text-sm text-muted-foreground">
            {multi.status === "COMPLETED" ? "Мульти-заказ завершён" : "Заказ уже в работе"}
          </p>
        )}
      </Screen>
    </>
  );
}
