import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { KeyRound, Loader2 } from "lucide-react";
import { AppFrame, Field, PrimaryButton, Screen, TopBar } from "@/components/app/Shell";
import { PhoneField } from "@/components/app/PhoneField";
import { ChatThread } from "@/components/app/ChatThread";
import { fullPhone, recoveryGet, recoverySend, type RecoveryMessage } from "@/lib/api";
import { toast } from "sonner";

/** "Forgot password?" — support chat that works before login (recovery-<phone> thread). */
export default function CourierRecovery() {
  const location = useLocation();
  const initial = ((location.state as { phone?: string } | null)?.phone ?? "").slice(0, 9);
  const [phone, setPhone] = useState<string>(initial);
  const [started, setStarted] = useState<boolean>(false);
  const [messages, setMessages] = useState<RecoveryMessage[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  useEffect(() => {
    if (!started) return;
    let alive = true;
    const load = async () => {
      try {
        const r = await recoveryGet(fullPhone(phone));
        if (alive && r.ok) setMessages(r.messages);
      } catch {
        // keep last state; next poll retries
      }
    };
    void load();
    const t = window.setInterval(load, 5000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, [started, phone]);

  const start = async () => {
    setLoading(true);
    try {
      const r = await recoveryGet(fullPhone(phone));
      setMessages(r.messages ?? []);
      setStarted(true);
    } catch {
      toast.error("Нет связи с сервером");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppFrame>
      <TopBar title="Восстановление пароля" back="/courier/login" />
      {!started ? (
        <Screen className="flex flex-col">
          <div className="card-soft p-5 animate-rise">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gold-soft">
              <KeyRound className="h-6 w-6 text-gold-deep" />
            </div>
            <p className="font-semibold">Забыли пароль?</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Укажите номер, на который зарегистрирован аккаунт, и напишите администратору. Новый пароль придёт сюда же.
            </p>
            <div className="mt-5">
              <Field label="Номер телефона">
                <PhoneField value={phone} onChange={setPhone} autoFocus={!initial} />
              </Field>
            </div>
          </div>
          <div className="mt-auto pt-8">
            <PrimaryButton disabled={phone.length !== 9 || loading} onClick={() => void start()}>
              {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : "Написать в поддержку"}
            </PrimaryButton>
          </div>
        </Screen>
      ) : (
        <Screen className="flex flex-col pb-2">
          <ChatThread
            className="flex-1"
            items={messages.map((m) => ({
              id: m.id,
              mine: !m.fromAdmin,
              text: m.text,
              timestamp: m.timestamp,
              author: m.fromAdmin ? "Администратор" : undefined,
            }))}
            onSend={(t) => {
              const temp: RecoveryMessage = { id: `tmp-${Date.now()}`, fromAdmin: false, text: t, timestamp: Date.now(), secret: false, consumed: false };
              setMessages((prev) => [...prev, temp]);
              void recoverySend(fullPhone(phone), t).catch(() => toast.error("Не отправлено — проверьте интернет"));
            }}
            placeholder="Например: забыл пароль, мой номер…"
            emptyText="Опишите проблему — администратор ответит в течение дня."
          />
        </Screen>
      )}
    </AppFrame>
  );
}
