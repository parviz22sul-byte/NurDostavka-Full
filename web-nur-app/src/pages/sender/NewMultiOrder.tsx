import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Info, Package, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field, PrimaryButton, Screen, SectionTitle, TopBar, inputClass } from "@/components/app/Shell";
import { PhoneField } from "@/components/app/PhoneField";
import { cn } from "@/lib/utils";
import { createMultiOrder } from "@/lib/actions";
import { fullPhone, normalizePhone } from "@/lib/api";
import { containsPhone, money, multiTariffPrice, TARIFF_EMOJI, TARIFF_LABEL, tariffEnabled } from "@/lib/format";
import { useOrderSettings } from "@/lib/useCloud";
import { useSender } from "./SenderLayout";
import type { Tariff } from "@/lib/types";

interface DeliveryDraft {
  phone: string;
  to: string;
  desc: string;
  comment: string;
}

const emptyDelivery = (): DeliveryDraft => ({ phone: "", to: "", desc: "", comment: "" });

/** Multi-order creation — web port of CreateMultiOrderScreen (min 2 deliveries, one tariff). */
export default function NewMultiOrder() {
  const { user } = useSender();
  const navigate = useNavigate();
  const settings = useOrderSettings();

  const [from, setFrom] = useState<string>("");
  const [senderPhone, setSenderPhone] = useState<string>(normalizePhone(user.workPhone || user.phone));
  const [deliveries, setDeliveries] = useState<DeliveryDraft[]>([emptyDelivery(), emptyDelivery()]);
  const [tariff, setTariff] = useState<Tariff>("WALK");
  const [busy, setBusy] = useState<boolean>(false);

  const perDelivery = multiTariffPrice(tariff, settings);
  const total = deliveries.length * perDelivery;
  const tariffs = ["WALK", "MOTO", "AUTO"] as Tariff[];

  const update = (i: number, patch: Partial<DeliveryDraft>): void =>
    setDeliveries((list) => list.map((d, j) => (j === i ? { ...d, ...patch } : d)));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (from.trim().length < 3) return toast.error("Укажите адрес забора");
    if (senderPhone.length !== 9) return toast.error("Проверьте ваш телефон — нужно 9 цифр");
    if (deliveries.length < 2) return toast.error("Минимум две доставки");
    if (deliveries.some((d) => d.to.trim().length < 3)) return toast.error("Заполните адрес каждой доставки");
    if (deliveries.some((d) => d.phone.length !== 9)) return toast.error("Телефон получателя — 9 цифр");
    if (deliveries.some((d) => containsPhone(d.desc) || containsPhone(d.comment)))
      return toast.error("Не пишите телефон в описании и комментарии — для него есть отдельное поле");

    setBusy(true);
    const multi = createMultiOrder(
      user,
      from,
      fullPhone(senderPhone),
      deliveries.map((d) => ({ recipientPhone: fullPhone(d.phone), toAddress: d.to, description: d.desc, comment: d.comment })),
      tariff,
    );
    toast.success(`Мульти-заказ ${multi.number} создан — ищем курьера`);
    navigate(`/sender/multi/${multi.id}`, { replace: true });
  };

  return (
    <>
      <TopBar title="Мульти-заказ" back="/sender" />
      <form onSubmit={submit}>
        <Screen className="space-y-4">
          <div className="flex gap-3 rounded-2xl bg-navy p-4 text-white animate-rise">
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
            <p className="text-sm leading-relaxed text-white/85">
              Одна машина заберёт все посылки с одной точки и развезёт по адресам. Цена — за каждую доставку.
            </p>
          </div>

          <SectionTitle>Забор</SectionTitle>
          <Field label="Откуда забрать все посылки">
            <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Магазин, офис, склад…" className={inputClass} />
          </Field>
          <Field label="Ваш телефон для курьера">
            <PhoneField value={senderPhone} onChange={setSenderPhone} />
          </Field>

          <SectionTitle>Доставки · {deliveries.length}</SectionTitle>
          {deliveries.map((d, i) => (
            <div key={i} className="card-soft space-y-3 p-4">
              <div className="flex items-center justify-between">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gold-soft font-display text-sm font-semibold text-gold-deep">
                  {i + 1}
                </span>
                {deliveries.length > 2 ? (
                  <button
                    type="button"
                    aria-label="Убрать доставку"
                    onClick={() => setDeliveries((list) => list.filter((_, j) => j !== i))}
                    className="press flex h-8 w-8 items-center justify-center rounded-full bg-danger-soft"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </button>
                ) : null}
              </div>
              <Field label="Адрес доставки">
                <input value={d.to} onChange={(e) => update(i, { to: e.target.value })} placeholder="Улица, дом, квартира" className={inputClass} />
              </Field>
              <Field label="Телефон получателя">
                <PhoneField value={d.phone} onChange={(v) => update(i, { phone: v })} />
              </Field>
              <Field label="Что везём">
                <input value={d.desc} onChange={(e) => update(i, { desc: e.target.value })} placeholder="Документы, коробка…" className={inputClass} />
              </Field>
              <Field label="Комментарий, необязательно">
                <input value={d.comment} onChange={(e) => update(i, { comment: e.target.value })} placeholder="Подъезд, этаж…" className={inputClass} />
              </Field>
            </div>
          ))}

          <button
            type="button"
            onClick={() => setDeliveries((list) => [...list, emptyDelivery()])}
            className="press flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-gold/40 bg-secondary py-4 text-[15px] font-semibold text-navy"
          >
            <Package className="h-5 w-5" /> Добавить доставку
          </button>

          <SectionTitle>Тариф</SectionTitle>
          <div className="grid grid-cols-3 gap-2.5">
            {tariffs.map((t) => {
              const enabled = tariffEnabled(t, settings);
              const selected = enabled && tariff === t;
              return (
                <button
                  key={t}
                  type="button"
                  disabled={!enabled}
                  onClick={() => setTariff(t)}
                  className={cn(
                    "press flex h-[136px] flex-col items-center justify-center rounded-[20px] border-2 px-2 transition-colors",
                    !enabled && "pointer-events-none border-border/60 bg-foreground/[0.08]",
                    enabled && selected && "border-gold bg-navy text-white",
                    enabled && !selected && "border-border bg-card",
                  )}
                >
                  <span className={cn("text-3xl", !enabled && "opacity-40")}>{TARIFF_EMOJI[t]}</span>
                  <span className={cn("mt-2 text-sm font-bold", !enabled && "text-muted-foreground/70")}>{TARIFF_LABEL[t]}</span>
                  {!enabled ? (
                    <span className="text-xs font-semibold text-muted-foreground/70">Недоступен</span>
                  ) : (
                    <span className={cn("text-lg font-extrabold", selected ? "text-gold" : "text-navy")}>
                      {money(multiTariffPrice(t, settings))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex flex-col items-center rounded-2xl border-2 border-gold bg-gold-soft px-4 py-4">
            <span className="text-xs text-muted-foreground">
              {TARIFF_EMOJI[tariff]} {TARIFF_LABEL[tariff]} · {money(perDelivery)} × {deliveries.length} доставок
            </span>
            <span className="mt-1 font-display text-xl font-semibold">{money(total)}</span>
          </div>
          <p className="px-1 text-xs text-muted-foreground">Оплата наличными курьеру при получении посылок.</p>

          <div className="pt-4">
            <PrimaryButton type="submit" disabled={busy}>
              Создать мульти-заказ за {money(total)}
            </PrimaryButton>
          </div>
        </Screen>
      </form>
    </>
  );
}
