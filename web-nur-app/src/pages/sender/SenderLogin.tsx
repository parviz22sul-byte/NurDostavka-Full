import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, MessageSquareText, Send } from "lucide-react";
import { toast } from "sonner";
import { AppFrame, Field, PrimaryButton, TopBar, inputClass } from "@/components/app/Shell";
import { PhoneField } from "@/components/app/PhoneField";
import { InstallHint } from "@/components/app/InstallHint";
import { fullPhone, requestCode, verifyCode, type RequestCodeResult } from "@/lib/api";
import { cloud } from "@/lib/cloud";
import { findUserByPhone, markOnline, registerSender } from "@/lib/actions";
import { setSession } from "@/lib/session";
import { prettyPhone } from "@/lib/format";

type Step = "phone" | "code" | "name";

export default function SenderLogin() {
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState<string>("");
  const [code, setCode] = useState<string>("");
  const [name, setName] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);
  const [delivery, setDelivery] = useState<RequestCodeResult | null>(null);
  const [error, setError] = useState<string>("");

  const finish = (userId: string) => {
    setSession("sender", { userId, phone: fullPhone(phone), at: Date.now() });
    navigate("/sender", { replace: true });
  };

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    if (phone.length !== 9) {
      setError("Введите 9 цифр номера");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await requestCode(fullPhone(phone));
      if (!res.success) throw new Error(res.error ?? "fail");
      setDelivery(res);
      setStep("code");
      if (res.sent === "need_link" && res.botUrl) window.open(res.botUrl, "_blank");
    } catch {
      setError("Не удалось отправить код. Проверьте интернет и попробуйте снова.");
    } finally {
      setBusy(false);
    }
  };

  const checkCode = async (e: FormEvent) => {
    e.preventDefault();
    if (code.length < 4) return;
    setBusy(true);
    setError("");
    try {
      const res = await verifyCode(fullPhone(phone), code);
      if (!res.valid) {
        setError("Неверный код. Проверьте и попробуйте снова.");
        return;
      }
      await cloud.syncNow();
      const existing = findUserByPhone(phone, "SENDER");
      if (existing) {
        markOnline(existing, true);
        toast.success(`С возвращением, ${existing.name}!`);
        finish(existing.id);
      } else {
        setStep("name");
      }
    } catch {
      setError("Нет связи с сервером. Попробуйте ещё раз.");
    } finally {
      setBusy(false);
    }
  };

  const register = (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError("Введите ваше имя");
      return;
    }
    const u = registerSender(name, fullPhone(phone));
    toast.success("Добро пожаловать в Нур Доставка!");
    finish(u.id);
  };

  return (
    <AppFrame>
      {step === "phone" ? (
        <header className="night safe-top relative overflow-hidden rounded-b-[2rem] px-6 pb-8 text-white">
          <div className="pointer-events-none absolute -right-20 top-10 h-64 w-64 rounded-full border border-gold/15" />
          <div className="pointer-events-none absolute -right-6 top-24 h-40 w-40 rounded-full border border-gold/10" />
          <div className="relative flex items-center gap-3 pt-8 animate-rise">
            <img src="/icon.png" alt="" className="h-11 w-11 rounded-2xl shadow-lg" />
            <div>
              <p className="font-display text-[16px] font-semibold leading-tight">Нур Доставка</p>
              <p className="text-[13px] text-white/55">Душанбе</p>
            </div>
          </div>
          <h1 className="relative mt-8 font-display text-[30px] font-semibold leading-[1.1] animate-rise" style={{ animationDelay: "60ms" }}>
            Посылки и документы —<br />
            <span className="gold-text">за минуты</span>
          </h1>
          <p className="relative mt-3 max-w-[320px] text-[15px] leading-relaxed text-white/65">
            Курьер заберёт и доставит по городу. Цена известна заранее.
          </p>
        </header>
      ) : (
        <TopBar title="" />
      )}
      <div className="flex flex-1 flex-col px-5 pb-8">
        {step === "phone" && (
          <form onSubmit={sendCode} className="flex flex-1 flex-col pt-6 animate-rise">
            <h2 className="font-display text-[20px] font-semibold leading-tight">Вход по номеру</h2>
            <p className="mt-1.5 text-muted-foreground">Пришлём код подтверждения на ваш номер.</p>
            <div className="mt-6">
              <Field label="Номер телефона">
                <PhoneField value={phone} onChange={setPhone} autoFocus />
              </Field>
            </div>
            {error ? <p className="mt-3 px-1 text-sm text-destructive">{error}</p> : null}
            <div className="mt-auto pt-8">
              <PrimaryButton type="submit" disabled={busy || phone.length !== 9}>
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : "Получить код"}
              </PrimaryButton>
              <p className="mt-4 text-center text-xs leading-relaxed text-muted-foreground">
                Продолжая, вы соглашаетесь с{" "}
                <a href="https://nur-dostavka-backend.rork.app/privacy" target="_blank" rel="noreferrer" className="underline">
                  политикой конфиденциальности
                </a>{" "}
                и договором-офертой.
              </p>
              <div className="mt-5">
                <InstallHint />
              </div>
            </div>
          </form>
        )}

        {step === "code" && (
          <form onSubmit={checkCode} className="flex flex-1 flex-col animate-rise">
            <h1 className="font-display text-[26px] font-semibold leading-tight">Введите код</h1>
            <DeliveryNote delivery={delivery} phone={phone} />
            <div className="mt-6">
              <input
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="• • • •"
                className={`${inputClass} h-16 text-center font-display text-[28px] tracking-[0.5em]`}
              />
            </div>
            {error ? <p className="mt-3 px-1 text-sm text-destructive">{error}</p> : null}
            <button
              type="button"
              onClick={() => void sendCode()}
              disabled={busy}
              className="mt-4 self-center text-sm font-medium text-gold-deep"
            >
              Отправить код ещё раз
            </button>
            <div className="mt-auto space-y-3 pt-8">
              <PrimaryButton type="submit" disabled={busy || code.length < 4}>
                {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : "Войти"}
              </PrimaryButton>
              <PrimaryButton variant="ghost" onClick={() => { setStep("phone"); setCode(""); setError(""); }}>
                Изменить номер
              </PrimaryButton>
            </div>
          </form>
        )}

        {step === "name" && (
          <form onSubmit={register} className="flex flex-1 flex-col animate-rise">
            <h1 className="font-display text-[26px] font-semibold leading-tight">Как вас зовут?</h1>
            <p className="mt-2 text-muted-foreground">Имя увидит курьер, который заберёт посылку.</p>
            <div className="mt-8">
              <Field label="Ваше имя">
                <input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Например, Фаррух"
                  className={inputClass}
                  autoComplete="given-name"
                />
              </Field>
            </div>
            {error ? <p className="mt-3 px-1 text-sm text-destructive">{error}</p> : null}
            <div className="mt-auto pt-8">
              <PrimaryButton type="submit" disabled={name.trim().length < 2}>
                Готово
              </PrimaryButton>
            </div>
          </form>
        )}
      </div>
    </AppFrame>
  );
}

function DeliveryNote({ delivery, phone }: { delivery: RequestCodeResult | null; phone: string }) {
  if (delivery?.sent === "sms") {
    return (
      <p className="mt-2 flex items-start gap-2 text-muted-foreground">
        <MessageSquareText className="mt-0.5 h-5 w-5 shrink-0 text-gold-deep" />
        Код отправлен SMS на {prettyPhone(phone)}
      </p>
    );
  }
  if (delivery?.sent === "telegram") {
    return (
      <p className="mt-2 flex items-start gap-2 text-muted-foreground">
        <Send className="mt-0.5 h-5 w-5 shrink-0 text-[#229ED9]" />
        Код отправлен в Telegram (бот @NurKod_bot)
      </p>
    );
  }
  return (
    <div className="mt-3 rounded-2xl bg-gold-soft p-4 text-[15px]">
      <p className="font-medium">Получите код в Telegram</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Откройте бота и нажмите «Запустить» — код придёт сразу.
      </p>
      {delivery?.botUrl ? (
        <a
          href={delivery.botUrl}
          target="_blank"
          rel="noreferrer"
          className="press mt-3 flex h-11 items-center justify-center gap-2 rounded-xl bg-[#229ED9] font-semibold text-white"
        >
          <Send className="h-4 w-4" /> Открыть Telegram
        </a>
      ) : null}
    </div>
  );
}
