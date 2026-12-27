import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { AppFrame, Field, PrimaryButton, inputClass } from "@/components/app/Shell";
import { PhoneField } from "@/components/app/PhoneField";
import { InstallHint } from "@/components/app/InstallHint";
import { consumeSecret, courierLogin, fullPhone } from "@/lib/api";
import { cloud } from "@/lib/cloud";
import { setSession } from "@/lib/session";
import { cn } from "@/lib/utils";

const ERRORS: Record<string, string> = {
  account_not_found: "Курьер с таким номером не найден. Регистрация — через Telegram-бота.",
  no_password: "Пароль ещё не выдан. Напишите в поддержку — «Забыли пароль?».",
  wrong_password: "Неверный пароль",
  invalid_password: "Пароль — 6 цифр",
  invalid_phone: "Введите 9 цифр номера",
};

export default function CourierLogin() {
  const navigate = useNavigate();
  const [phone, setPhone] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [show, setShow] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (phone.length !== 9 || password.length < 4) return;
    setBusy(true);
    setError("");
    try {
      const res = await courierLogin(fullPhone(phone), password);
      if (!res.ok || !res.user) {
        setError(
          res.error === "locked"
            ? `Слишком много попыток. Попробуйте через ${res.minutes ?? 15} мин.`
            : ERRORS[res.error ?? ""] ?? "Не удалось войти",
        );
        return;
      }
      const userId = String(res.user.id ?? res.recordId);
      setSession("courier", { userId, phone: fullPhone(phone), at: Date.now() });
      void consumeSecret(fullPhone(phone)).catch(() => undefined);
      await cloud.syncNow();
      toast.success(`Добро пожаловать, ${res.user.name}!`);
      navigate("/courier", { replace: true });
    } catch {
      setError("Нет связи с сервером. Проверьте интернет.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppFrame className="night text-white">
      <form onSubmit={submit} className="safe-top flex flex-1 flex-col px-5 pb-8 pt-10 animate-rise">
        <div className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gold/15">
          <img src="/icon.png" alt="" className="h-10 w-10 rounded-xl" />
        </div>
        <h1 className="font-display text-[26px] font-semibold leading-tight">
          Нур <span className="gold-text">Курьер</span>
        </h1>
        <p className="mt-2 text-white/60">Войдите по номеру телефона и паролю, который прислал бот.</p>

        <div className="mt-8 space-y-4 [&_span]:text-white/60 [&_input]:border-white/10 [&_input]:bg-white/[0.07] [&_input]:text-white">
          <Field label="Номер телефона">
            <div className="[&>div>span]:!text-white">
              <PhoneField value={phone} onChange={setPhone} autoFocus />
            </div>
          </Field>
          <Field label="Пароль">
            <div className="relative">
              <input
                type={show ? "text" : "password"}
                inputMode="numeric"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="6 цифр"
                className={cn(inputClass, "pr-12 font-display tracking-[0.3em]")}
              />
              <button
                type="button"
                aria-label={show ? "Скрыть пароль" : "Показать пароль"}
                onClick={() => setShow((s) => !s)}
                className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-white/60"
              >
                {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </Field>
        </div>

        {error ? <p className="mt-4 rounded-xl bg-red-500/15 px-3 py-2.5 text-sm text-red-200">{error}</p> : null}

        <Link to="/courier/recovery" state={{ phone }} className="mt-4 self-end text-sm font-medium text-gold">
          Забыли пароль?
        </Link>

        <div className="mt-auto space-y-3 pt-10">
          <PrimaryButton type="submit" disabled={busy || phone.length !== 9 || password.length < 4}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : "Войти"}
          </PrimaryButton>
          <a
            href="https://t.me/Reg_nur_kurer_bot"
            target="_blank"
            rel="noreferrer"
            className="press flex h-12 items-center justify-center gap-2 rounded-2xl border border-white/12 text-[15px] font-medium text-white/80"
          >
            <Send className="h-4 w-4 text-[#2AABEE]" /> Стать курьером — через Telegram
          </a>
          <InstallHint dark />
        </div>
      </form>
    </AppFrame>
  );
}
