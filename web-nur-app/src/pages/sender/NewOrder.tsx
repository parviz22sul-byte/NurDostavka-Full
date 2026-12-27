import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Field, PrimaryButton, Screen, SectionTitle, TopBar, inputClass } from "@/components/app/Shell";
import { PhoneField } from "@/components/app/PhoneField";
import { cn } from "@/lib/utils";
import { createOrder } from "@/lib/actions";
import { downscaleImage, fullPhone, normalizePhone, uploadPhoto } from "@/lib/api";
import { TARIFF_EMOJI, TARIFF_LABEL, money, tariffEnabled, tariffPrice } from "@/lib/format";
import { useOrderSettings } from "@/lib/useCloud";
import { useSender } from "./SenderLayout";
import type { Tariff } from "@/lib/types";

const PLACES = [
  "Центр города (площадь Дусти)",
  "ТЦ Корвон",
  "ТЦ Садбарг",
  "ТЦ Пойтахт",
  "Ж/Д Вокзал",
  "Аэропорт",
];

export default function NewOrder() {
  const { user } = useSender();
  const navigate = useNavigate();
  const settings = useOrderSettings();
  const fileRef = useRef<HTMLInputElement>(null);

  const [from, setFrom] = useState<string>("");
  const [to, setTo] = useState<string>("");
  const [desc, setDesc] = useState<string>("");
  const [weight, setWeight] = useState<string>("");
  const [note, setNote] = useState<string>("");
  const [senderPhone, setSenderPhone] = useState<string>(normalizePhone(user.workPhone || user.phone));
  const [recipientName, setRecipientName] = useState<string>("");
  const [recipientPhone, setRecipientPhone] = useState<string>("");
  const [tariff, setTariff] = useState<Tariff>("WALK");
  const [photo, setPhoto] = useState<string | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);

  const valid =
    from.trim().length > 2 &&
    to.trim().length > 2 &&
    desc.trim().length > 1 &&
    senderPhone.length === 9 &&
    recipientPhone.length === 9;

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const data = await downscaleImage(file);
      const url = await uploadPhoto(data);
      setPhoto(url);
    } catch {
      toast.error("Не удалось загрузить фото");
    } finally {
      setUploading(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!valid || busy) return;
    setBusy(true);
    const order = createOrder(user, {
      fromAddress: from,
      toAddress: to,
      description: desc,
      weight,
      note,
      senderPhone: fullPhone(senderPhone),
      recipientPhone: fullPhone(recipientPhone),
      recipientName: recipientName.trim(),
      tariff,
      photoUrl: photo,
    });
    toast.success("Заказ создан — ищем курьера");
    navigate(`/sender/order/${order.id}`, { replace: true });
  };

  const tariffs = ["WALK", "MOTO", "AUTO"] as Tariff[];

  return (
    <>
      <TopBar title="Новый заказ" back="/sender" />
      <form onSubmit={submit}>
        <Screen className="space-y-4">
          <SectionTitle>Маршрут</SectionTitle>
          <Field label="Откуда забрать">
            <input value={from} onChange={(e) => setFrom(e.target.value)} placeholder="Улица, дом, ориентир" className={inputClass} />
          </Field>
          <div className="-mt-1 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
            {PLACES.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setFrom(p)}
                className="press shrink-0 rounded-full border border-border bg-card px-3 py-1.5 text-[13px]"
              >
                {p}
              </button>
            ))}
          </div>
          <Field label="Куда доставить">
            <input value={to} onChange={(e) => setTo(e.target.value)} placeholder="Улица, дом, квартира" className={inputClass} />
          </Field>

          <SectionTitle>Посылка</SectionTitle>
          <Field label="Что везём">
            <input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Документы, коробка, пакет…" className={inputClass} />
          </Field>
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <Field label="Вес (кг), необязательно">
              <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value.slice(0, 6))} placeholder="1" className={inputClass} />
            </Field>
            <div className="flex flex-col">
              <span className="mb-1.5 block px-1 text-[13px] font-medium text-muted-foreground">Фото</span>
              {photo ? (
                <div className="relative h-[52px] w-[52px] overflow-hidden rounded-2xl">
                  <img src={photo} alt="Фото посылки" className="h-full w-full object-cover" />
                  <button
                    type="button"
                    aria-label="Убрать фото"
                    onClick={() => setPhoto(null)}
                    className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="press flex h-[52px] w-[52px] items-center justify-center rounded-2xl border border-dashed border-input bg-card"
                  aria-label="Добавить фото"
                >
                  {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5 text-muted-foreground" />}
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void pickPhoto(e.target.files?.[0])} />
            </div>
          </div>

          <SectionTitle>Контакты</SectionTitle>
          <Field label="Ваш телефон для курьера">
            <PhoneField value={senderPhone} onChange={setSenderPhone} />
          </Field>
          <Field label="Имя получателя, необязательно">
            <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="Кто примет посылку" className={inputClass} />
          </Field>
          <Field label="Телефон получателя">
            <PhoneField value={recipientPhone} onChange={setRecipientPhone} />
          </Field>
          <Field label="Комментарий курьеру, необязательно">
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              placeholder="Подъезд, этаж, домофон…"
              className={cn(inputClass, "h-auto py-3")}
            />
          </Field>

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
                      {money(tariffPrice(t, settings))}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <p className="px-1 text-xs text-muted-foreground">Оплата наличными курьеру при получении посылки.</p>

          <div className="pt-4">
            <PrimaryButton type="submit" disabled={!valid || busy || uploading}>
              Заказать за {money(tariffPrice(tariff, settings))}
            </PrimaryButton>
          </div>
        </Screen>
      </form>
    </>
  );
}
