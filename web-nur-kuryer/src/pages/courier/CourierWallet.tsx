import { useMemo, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Camera, Check, Copy, Loader2, Receipt, X } from "lucide-react";
import { toast } from "sonner";
import { Field, PrimaryButton, Screen, SectionTitle, TopBar, inputClass } from "@/components/app/Shell";
import { cn } from "@/lib/utils";
import { MIN_TOPUP, requestTopUp } from "@/lib/actions";
import { downscaleImage, uploadPhoto } from "@/lib/api";
import { dateTime, money } from "@/lib/format";
import { MAX_DEBT } from "@/lib/types";
import { useOrderSettings, usePaymentSettings, useTopUps, useTransactions } from "@/lib/useCloud";
import { useCourier } from "./CourierLayout";

const TOPUP_STATUS = {
  PENDING: { label: "На проверке", cls: "bg-gold-soft text-gold-deep" },
  APPROVED: { label: "Зачислено", cls: "bg-success-soft text-success" },
  REJECTED: { label: "Отклонено", cls: "bg-danger-soft text-destructive" },
} as const;

export default function CourierWallet() {
  const { user } = useCourier();
  const settings = useOrderSettings();
  const pay = usePaymentSettings();
  const topups = useTopUps();
  const txs = useTransactions();
  const fileRef = useRef<HTMLInputElement>(null);
  const [amount, setAmount] = useState<string>("");
  const [proof, setProof] = useState<string | null>(null);
  const [uploading, setUploading] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  const balance = (user.balance ?? 0) - (user.debt ?? 0);
  const myTopups = useMemo(
    () => topups.filter((t) => t.courierId === user.id).sort((a, b) => b.timestamp - a.timestamp),
    [topups, user.id],
  );
  const myTx = useMemo(
    () => txs.filter((t) => t.courierId === user.id).sort((a, b) => b.timestamp - a.timestamp).slice(0, 30),
    [txs, user.id],
  );
  const value = Number(amount.replace(",", "."));
  const canSend = value >= MIN_TOPUP && !uploading;
  const ordersLeft = Math.max(0, Math.floor((balance + MAX_DEBT) / Math.max(settings.commission, 0.01)));

  const pickProof = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      setProof(await uploadPhoto(await downscaleImage(file)));
    } catch {
      toast.error("Не удалось загрузить чек");
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <TopBar title="Кошелёк" />
      <Screen className="space-y-4">
        <div className="night relative overflow-hidden rounded-3xl p-5 text-white animate-rise">
          <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full border border-gold/20" />
          <p className="text-sm text-white/60">Баланс</p>
          <p className={cn("font-display text-[38px] font-semibold leading-tight", balance < 0 ? "text-red-300" : "gold-text")}>
            {money(balance)}
          </p>
          <p className="mt-2 text-sm text-white/60">
            Комиссия {money(settings.commission)} за каждый доставленный заказ · хватит ещё на {ordersLeft}
          </p>
        </div>

        <SectionTitle>Пополнить баланс</SectionTitle>
        <div className="card-soft space-y-4 p-4">
          {pay.cardNumber ? (
            <div className="rounded-2xl bg-secondary p-4">
              <p className="text-xs text-muted-foreground">Переведите на карту · {pay.bankName}</p>
              <div className="mt-1 flex items-center justify-between gap-2">
                <p className="font-display text-lg font-semibold tracking-wider">{pay.cardNumber}</p>
                <button
                  type="button"
                  aria-label="Скопировать номер карты"
                  onClick={() => {
                    void navigator.clipboard?.writeText(pay.cardNumber.replace(/\s/g, ""));
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1500);
                  }}
                  className="press flex h-10 w-10 items-center justify-center rounded-xl bg-card"
                >
                  {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>
          ) : null}
          <Field label={`Сумма перевода (от ${MIN_TOPUP} с.)`}>
            <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.,]/g, "").slice(0, 7))} placeholder="50" className={inputClass} />
          </Field>
          {proof ? (
            <div className="relative overflow-hidden rounded-2xl">
              <img src={proof} alt="Чек" className="max-h-48 w-full object-cover" />
              <button type="button" aria-label="Убрать чек" onClick={() => setProof(null)} className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="press flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-input text-[15px] font-medium text-muted-foreground"
            >
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />} Фото / скриншот чека
            </button>
          )}
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => void pickProof(e.target.files?.[0])} />
          <PrimaryButton
            disabled={!canSend}
            onClick={() => {
              requestTopUp(user, value, proof);
              setAmount("");
              setProof(null);
              toast.success("Отправлено на проверку администратору");
            }}
          >
            Отправить на проверку
          </PrimaryButton>
        </div>

        {myTopups.length > 0 ? (
          <>
            <SectionTitle>Мои пополнения</SectionTitle>
            <div className="card-soft divide-y divide-border/70">
              {myTopups.map((t) => (
                <div key={t.id} className="flex items-center gap-3 p-4">
                  <Receipt className="h-5 w-5 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{money(t.status === "APPROVED" && t.approvedAmount ? t.approvedAmount : t.amount)}</p>
                    <p className="text-xs text-muted-foreground">
                      {dateTime(t.timestamp)}
                      {t.status === "REJECTED" && t.rejectionReason ? ` · ${t.rejectionReason}` : ""}
                    </p>
                  </div>
                  <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", TOPUP_STATUS[t.status]?.cls)}>
                    {TOPUP_STATUS[t.status]?.label ?? t.status}
                  </span>
                </div>
              ))}
            </div>
          </>
        ) : null}

        {myTx.length > 0 ? (
          <>
            <SectionTitle>Операции</SectionTitle>
            <div className="card-soft divide-y divide-border/70">
              {myTx.map((t) => {
                const plus = t.type === "TOPUP";
                return (
                  <div key={t.id} className="flex items-center gap-3 p-4">
                    <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", plus ? "bg-success-soft" : "bg-secondary")}>
                      {plus ? <ArrowDownLeft className="h-4 w-4 text-success" /> : <ArrowUpRight className="h-4 w-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{t.description || (plus ? "Пополнение" : "Комиссия")}</p>
                      <p className="text-xs text-muted-foreground">{dateTime(t.timestamp)}</p>
                    </div>
                    <span className={cn("font-display text-sm font-semibold", plus ? "text-success" : "text-foreground")}>
                      {plus ? "+" : "−"}
                      {money(t.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        ) : null}
      </Screen>
    </>
  );
}
