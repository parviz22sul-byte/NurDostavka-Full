import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, KeyRound, Loader2, Send, ShieldCheck } from "lucide-react";
import { api, errorText } from "@/lib/api";
import { useAdmin } from "@/lib/AdminStore";
import { Logo } from "@/components/admin/Logo";
import { cn } from "@/lib/utils";

type Step = "phone" | "code" | "master";

export default function Login() {
  const { login } = useAdmin();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState<string>("+992 ");
  const [code, setCode] = useState<string>("");
  const [master, setMaster] = useState<string>("");
  const [botUrl, setBotUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string>("");

  const digits = phone.replace(/\D/g, "");

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    if (digits.length !== 12) {
      setError("Введите 9 цифр номера после +992");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await api.requestCode(`+${digits}`);
      if (res.error) {
        setError(errorText(res.error));
        return;
      }
      setBotUrl(res.sent === "need_link" ? res.botUrl ?? null : null);
      setStep("code");
    } catch {
      setError(errorText("network"));
    } finally {
      setBusy(false);
    }
  };

  const toMaster = (e: FormEvent) => {
    e.preventDefault();
    if (code.trim().length < 4) {
      setError("Введите 4-значный код из Телеграм");
      return;
    }
    setError("");
    setStep("master");
  };

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    if (!master.trim()) {
      setError("Введите мастер-код");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await api.verify(`+${digits}`, code.trim(), master.trim());
      if (!res.ok || !res.token) {
        setError(errorText(res.error));
        if (res.error === "invalid_code" || res.error === "code_not_requested") setStep("code");
        return;
      }
      login(res.token, res.admin?.name ?? "Администратор");
    } catch {
      setError(errorText("network"));
    } finally {
      setBusy(false);
    }
  };

  const stepIndex = step === "phone" ? 0 : step === "code" ? 1 : 2;

  return (
    <div className="navy-grain relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-5 py-10">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full border border-gold/10" />
      <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-gold/15" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-[28rem] w-[28rem] rounded-full border border-white/5" />

      <div className="relative w-full max-w-[400px] animate-rise">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>

        <div className="rounded-3xl bg-card p-6 shadow-2xl shadow-black/40 sm:p-8">
          <div className="mb-6 flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className={cn(
                  "h-1 flex-1 rounded-full transition-colors duration-500",
                  i <= stepIndex ? "bg-gold" : "bg-muted",
                )}
              />
            ))}
          </div>

          {step === "phone" && (
            <form onSubmit={sendCode} className="space-y-5">
              <div>
                <h1 className="text-xl font-semibold text-navy">Вход для администратора</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">Код придёт в Телеграм от бота @NurKod_bot</p>
              </div>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-navy">Номер телефона</span>
                <input
                  autoFocus
                  inputMode="tel"
                  maxLength={13}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="num h-12 w-full rounded-xl border bg-background px-4 text-lg font-medium text-navy outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/20"
                />
              </label>
              <SubmitButton busy={busy} icon={<Send className="h-4 w-4" />}>
                Получить код
              </SubmitButton>
            </form>
          )}

          {step === "code" && (
            <form onSubmit={toMaster} className="space-y-5">
              <BackButton onClick={() => setStep("phone")} />
              <div>
                <h1 className="text-xl font-semibold text-navy">Код из Телеграм</h1>
                <p className="mt-1.5 text-sm text-muted-foreground">Отправлен на номер +{digits}</p>
              </div>
              {botUrl && (
                <a
                  href={botUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-xl bg-sky-50 p-3.5 text-sm text-sky-800 ring-1 ring-sky-200 transition hover:bg-sky-100"
                >
                  <Send className="h-5 w-5 shrink-0" />
                  <span>
                    Откройте бота и нажмите «Старт» — код придёт туда. Затем вернитесь сюда.
                  </span>
                </a>
              )}
              <CodeInput value={code} onChange={setCode} />
              <SubmitButton busy={false} icon={<ArrowRight className="h-4 w-4" />}>
                Далее
              </SubmitButton>
              <button
                type="button"
                onClick={() => void sendCode()}
                className="w-full text-center text-sm font-medium text-muted-foreground hover:text-navy"
              >
                Отправить код ещё раз
              </button>
            </form>
          )}

          {step === "master" && (
            <form onSubmit={verify} className="space-y-5">
              <BackButton onClick={() => setStep("code")} />
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold-soft">
                  <KeyRound className="h-5 w-5 text-[hsl(36_80%_32%)]" />
                </div>
                <div>
                  <h1 className="text-xl font-semibold text-navy">Мастер-код</h1>
                  <p className="mt-1 text-sm text-muted-foreground">Второй уровень защиты администратора</p>
                </div>
              </div>
              <CodeInput value={master} onChange={setMaster} secret />
              <SubmitButton busy={busy} icon={<ShieldCheck className="h-4 w-4" />}>
                Войти
              </SubmitButton>
            </form>
          )}

          {error && (
            <p className="mt-4 rounded-xl bg-danger-soft px-4 py-3 text-sm font-medium text-destructive animate-rise">
              {error}
            </p>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-white/40">Защищённое соединение · сессия хранится 30 дней</p>
      </div>
    </div>
  );
}

function CodeInput({ value, onChange, secret }: { value: string; onChange: (v: string) => void; secret?: boolean }) {
  return (
    <input
      autoFocus
      inputMode="numeric"
      autoComplete="one-time-code"
      type={secret ? "password" : "text"}
      maxLength={6}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
      placeholder="• • • •"
      className="num h-16 w-full rounded-xl border bg-background text-center font-display text-3xl tracking-[0.5em] text-navy outline-none transition placeholder:text-muted-foreground/40 focus:border-gold focus:ring-4 focus:ring-gold/20"
    />
  );
}

function SubmitButton({ busy, icon, children }: { busy: boolean; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={busy}
      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-navy font-semibold text-white transition hover:bg-navy-2 active:scale-[0.98] disabled:opacity-60"
    >
      {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : icon}
      {children}
    </button>
  );
}

function BackButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-ml-1 flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-navy"
    >
      <ArrowLeft className="h-4 w-4" /> Назад
    </button>
  );
}
