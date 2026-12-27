import { useEffect, useState, type ReactNode } from "react";
import { Banknote, CreditCard, Loader2, LogOut, Share2, Wrench } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useAdmin } from "@/lib/AdminStore";
import { PageHeader } from "@/components/admin/Bits";
import type { AppStatus, OrderSettings, PaymentSettings, SocialLinks } from "@/lib/types";

/** Preset maintenance notices the admin can pick — shown in the apps in 3 languages. */
const MAINTENANCE_TEXTS = [
  "Идут технические работы — зайдите немного позже",
  "Мы обновляем приложение — скоро всё заработает",
  "Сервис временно приостановлен — зайдите в другое время",
];

export default function Settings() {
  const { social, payment, orderSettings, appStatus, run, logout, session } = useAdmin();
  const [links, setLinks] = useState<SocialLinks>(social);
  const [pay, setPay] = useState<PaymentSettings>(payment);
  const [pricing, setPricing] = useState<OrderSettings>(orderSettings);
  const [status, setStatus] = useState<AppStatus>(appStatus);
  const [busy, setBusy] = useState<"" | "social" | "pay" | "pricing" | "status">("");

  useEffect(() => setLinks(social), [social]);
  useEffect(() => setPay(payment), [payment]);
  useEffect(() => setPricing(orderSettings), [orderSettings]);
  useEffect(() => setStatus(appStatus), [appStatus]);

  const saveSocial = async () => {
    setBusy("social");
    await run("update_social_links", { socialLinks: links }, "Ссылки сохранены — появятся в приложениях");
    setBusy("");
  };
  const savePay = async () => {
    setBusy("pay");
    await run("update_payment_settings", { cardNumber: pay.cardNumber, bankName: pay.bankName }, "Реквизиты сохранены");
    setBusy("");
  };
  const savePricing = async () => {
    setBusy("pricing");
    const ok = await run(
      "update_order_settings",
      {
        walkPrice: Number(pricing.walkPrice) || 25,
        motoPrice: Number(pricing.motoPrice) || 28,
        autoPrice: Number(pricing.autoPrice) || 30,
        multiPrice: Number(pricing.multiPrice) || 25,
        multiWalkPrice: Number(pricing.multiWalkPrice) || 25,
        multiMotoPrice: Number(pricing.multiMotoPrice) || 28,
        multiAutoPrice: Number(pricing.multiAutoPrice) || 30,
        commission: Number(pricing.commission) || 0,
        motoEnabled: pricing.motoEnabled,
        autoEnabled: pricing.autoEnabled,
      },
      "Цены сохранены — приложения подхватят их при следующем запуске",
    );
    if (!ok) setBusy("");
  };
  const saveStatus = async () => {
    setBusy("status");
    const ok = await run(
      "update_app_status",
      {
        senderMaintenance: status.senderMaintenance,
        senderMessage: status.senderMessage,
        courierMaintenance: status.courierMaintenance,
        courierMessage: status.courierMessage,
      },
      status.senderMaintenance || status.courierMaintenance
        ? "Режим техработ включён — в приложениях появится надпись"
        : "Техработы отключены — приложения снова работают",
    );
    if (!ok) setBusy("");
  };

  const linkField = (key: keyof SocialLinks, label: string) => (
    <Input label={label} value={links[key]} onChange={(v) => setLinks((s) => ({ ...s, [key]: v }))} placeholder="https://..." />
  );

  return (
    <div className="space-y-4">
      <PageHeader title="Настройки" />

      <Section icon={<Banknote className="h-5 w-5" />} title="Цены и комиссия" text="Цена заказа считается по транспорту курьера, который его возьмёт: пеший — своя цена, мото — своя, авто — своя. Также процент компании с каждого заказа">
        <div className="grid gap-3 md:grid-cols-2">
          <NumberInput
            label="Цена доставки — пешком (сомони)"
            value={pricing.walkPrice}
            onChange={(v) => setPricing((p) => ({ ...p, walkPrice: v }))}
          />
          <NumberInput
            label="Цена доставки — мото (сомони)"
            value={pricing.motoPrice}
            onChange={(v) => setPricing((p) => ({ ...p, motoPrice: v }))}
          />
          <NumberInput
            label="Цена доставки — авто (сомони)"
            value={pricing.autoPrice}
            onChange={(v) => setPricing((p) => ({ ...p, autoPrice: v }))}
          />
          <NumberInput
            label="Мульти-заказ — пешком (сомони за доставку)"
            value={pricing.multiWalkPrice}
            onChange={(v) => setPricing((p) => ({ ...p, multiWalkPrice: v }))}
          />
          <NumberInput
            label="Мульти-заказ — мото (сомони за доставку)"
            value={pricing.multiMotoPrice}
            onChange={(v) => setPricing((p) => ({ ...p, multiMotoPrice: v }))}
          />
          <NumberInput
            label="Мульти-заказ — авто (сомони за доставку)"
            value={pricing.multiAutoPrice}
            onChange={(v) => setPricing((p) => ({ ...p, multiAutoPrice: v }))}
          />
          <NumberInput
            label="Комиссия компании с заказа (сомони)"
            value={pricing.commission}
            step={0.5}
            onChange={(v) => setPricing((p) => ({ ...p, commission: v }))}
          />
        </div>
        <p className="mt-4 mb-2 text-sm font-semibold text-navy">Какие тарифы доступны отправителям</p>
        <div className="grid gap-3 md:grid-cols-2">
          <TariffToggle
            title="Мото-доставка"
            subtitle="Если выключить — отправители не смогут заказывать мото"
            checked={pricing.motoEnabled}
            onChange={(v) => setPricing((p) => ({ ...p, motoEnabled: v }))}
          />
          <TariffToggle
            title="Авто-доставка"
            subtitle="Если выключить — отправители не смогут заказывать авто"
            checked={pricing.autoEnabled}
            onChange={(v) => setPricing((p) => ({ ...p, autoEnabled: v }))}
          />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Пеший курьер доступен всегда — заказ хотя бы одного тарифа всегда возможен.</p>
        <Save busy={busy === "pricing"} onClick={() => void savePricing()} />
      </Section>

      <Section icon={<Wrench className="h-5 w-5" />} title="Режим техработ" text="Если включить — при входе в приложение будет выбранная надпись вместо обычных экранов. После выключения приложения снова работают">
        <div className="grid gap-3 md:grid-cols-2">
          <MaintenanceCard
            title="Приложение отправителей"
            enabled={status.senderMaintenance}
            message={status.senderMessage}
            onEnabled={(v) => setStatus((s) => ({ ...s, senderMaintenance: v }))}
            onMessage={(m) => setStatus((s) => ({ ...s, senderMessage: m }))}
          />
          <MaintenanceCard
            title="Приложение курьеров"
            enabled={status.courierMaintenance}
            message={status.courierMessage}
            onEnabled={(v) => setStatus((s) => ({ ...s, courierMaintenance: v }))}
            onMessage={(m) => setStatus((s) => ({ ...s, courierMessage: m }))}
          />
        </div>
        <Save busy={busy === "status"} onClick={() => void saveStatus()} />
      </Section>

      <Section icon={<CreditCard className="h-5 w-5" />} title="Реквизиты для пополнения" text="Курьеры видят их на экране пополнения баланса">
        <div className="grid gap-3 md:grid-cols-2">
          <Input label="Номер карты" value={pay.cardNumber} onChange={(v) => setPay((p) => ({ ...p, cardNumber: v }))} />
          <Input label="Получатель / банк" value={pay.bankName} onChange={(v) => setPay((p) => ({ ...p, bankName: v }))} />
        </div>
        <Save busy={busy === "pay"} onClick={() => void savePay()} />
      </Section>

      <Section icon={<Share2 className="h-5 w-5" />} title="Соцсети" text="Пустое поле — кнопка в приложении скрыта">
        <p className="mb-2 text-sm font-semibold text-navy">Для отправителей</p>
        <div className="grid gap-3 md:grid-cols-3">
          {linkField("senderInstagram", "Instagram")}
          {linkField("senderTelegram", "Telegram")}
          {linkField("senderWhatsapp", "WhatsApp")}
        </div>
        <p className="mb-2 mt-5 text-sm font-semibold text-navy">Для курьеров</p>
        <div className="grid gap-3 md:grid-cols-3">
          {linkField("courierInstagram", "Instagram")}
          {linkField("courierTelegram", "Telegram")}
          {linkField("courierWhatsapp", "WhatsApp")}
        </div>
        <Save busy={busy === "social"} onClick={() => void saveSocial()} />
      </Section>

      <div className="panel flex items-center justify-between p-5">
        <div>
          <p className="font-semibold text-navy">{session?.name || "Администратор"}</p>
          <p className="text-sm text-muted-foreground">Сессия действует 30 дней</p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-semibold text-destructive hover:bg-danger-soft"
        >
          <LogOut className="h-4 w-4" /> Выйти
        </button>
      </div>
    </div>
  );
}

function Section({ icon, title, text, children }: { icon: ReactNode; title: string; text: string; children: ReactNode }) {
  return (
    <section className="panel p-5 md:p-6 animate-rise">
      <div className="mb-5 flex items-start gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-soft text-[hsl(36_80%_32%)]">{icon}</span>
        <div>
          <h2 className="text-base font-semibold text-navy">{title}</h2>
          <p className="text-sm text-muted-foreground">{text}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

function Input({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted-foreground">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20"
      />
    </label>
  );
}

function NumberInput({ label, value, onChange, step }: { label: string; value: number; onChange: (v: number) => void; step?: number }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted-foreground">{label}</span>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          onChange(Number.isFinite(n) ? n : 0);
        }}
        className="num h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20"
      />
    </label>
  );
}

function TariffToggle({ title, subtitle, checked, onChange }: { title: string; subtitle: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-xl border p-3.5">
      <span>
        <span className="block text-sm font-semibold text-navy">{title}</span>
        <span className="block text-xs text-muted-foreground">{subtitle}</span>
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

function MaintenanceCard({
  title,
  enabled,
  message,
  onEnabled,
  onMessage,
}: {
  title: string;
  enabled: boolean;
  message: number;
  onEnabled: (v: boolean) => void;
  onMessage: (m: number) => void;
}) {
  return (
    <div className="rounded-xl border p-4">
      <div className="flex items-center justify-between gap-3">
        <span>
          <span className="block text-sm font-semibold text-navy">{title}</span>
          <span className={`block text-xs font-medium ${enabled ? "text-destructive" : "text-muted-foreground"}`}>
            {enabled ? "Приложение заблокировано" : "Приложение работает"}
          </span>
        </span>
        <Switch checked={enabled} onCheckedChange={onEnabled} />
      </div>
      {enabled && (
        <div className="mt-3 space-y-2 border-t pt-3">
          <p className="text-xs font-semibold text-muted-foreground">Какая надпись будет показана:</p>
          {MAINTENANCE_TEXTS.map((text, i) => (
            <label key={i} className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="radio"
                name={`maintenance-${title}`}
                checked={message === i + 1}
                onChange={() => onMessage(i + 1)}
                className="mt-1 accent-navy"
              />
              <span>{text}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}

function Save({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      className="mt-5 flex h-11 items-center gap-2 rounded-xl bg-navy px-6 font-semibold text-white transition hover:bg-navy-2 active:scale-[0.98] disabled:opacity-60"
    >
      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
      Сохранить
    </button>
  );
}
