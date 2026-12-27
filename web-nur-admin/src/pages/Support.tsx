import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Loader2, MessagesSquare, Send } from "lucide-react";
import { useAdmin, useThreads } from "@/lib/AdminStore";
import { shortTime, when } from "@/lib/format";
import { Avatar, Chips, Empty, PageHeader, Pill } from "@/components/admin/Bits";
import { cn } from "@/lib/utils";

type Filter = "all" | "COURIER" | "SENDER";

export default function Support() {
  const { threadId } = useParams();
  const threads = useThreads();
  const [filter, setFilter] = useState<Filter>("all");

  const shown = useMemo(
    () => threads.filter((t) => filter === "all" || t.user?.role === filter),
    [threads, filter],
  );

  return (
    <div>
      <div className={cn(threadId && "hidden lg:block")}>
        <PageHeader title="Поддержка" subtitle="Переписка с курьерами и отправителями" />
      </div>
      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        <div className={cn("space-y-3", threadId && "hidden lg:block")}>
          <Chips<Filter>
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "Все" },
              { value: "COURIER", label: "Курьеры" },
              { value: "SENDER", label: "Отправители" },
            ]}
          />
          <div className="panel overflow-hidden">
            {shown.length === 0 ? (
              <Empty icon={<MessagesSquare className="h-6 w-6" />} title="Переписок нет" />
            ) : (
              <ul className="max-h-[70vh] divide-y overflow-y-auto">
                {shown.map((t) => (
                  <li key={t.threadId}>
                    <Link
                      to={`/support/${t.threadId}`}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/50",
                        threadId === t.threadId && "bg-gold-soft/60",
                      )}
                    >
                      <Avatar name={t.user?.name} size={40} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate font-semibold text-navy">{t.user?.name ?? "Пользователь"}</p>
                          <span className="shrink-0 text-xs text-muted-foreground">{shortTime(t.last.timestamp)}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <p className={cn("flex-1 truncate text-sm", t.unread ? "font-medium text-navy" : "text-muted-foreground")}>
                            {t.last.fromAdmin ? "Вы: " : ""}
                            {t.last.text}
                          </p>
                          {t.unread > 0 && (
                            <span className="num rounded-full bg-gold px-1.5 text-[11px] font-bold text-navy">{t.unread}</span>
                          )}
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        <div className={cn(!threadId && "hidden lg:block")}>
          {threadId ? (
            <Thread threadId={threadId} />
          ) : (
            <div className="panel">
              <Empty icon={<MessagesSquare className="h-6 w-6" />} title="Выберите переписку" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Thread({ threadId }: { threadId: string }) {
  const nav = useNavigate();
  const { messages, usersById, run, recovery } = useAdmin();
  const isRecovery = threadId.startsWith("recovery-");
  const recoveryTicket = recovery.find((t) => t.id === threadId);
  const user = usersById.get(threadId) ?? (isRecovery
    ? { id: threadId, role: "COURIER" as const, name: "Восстановление пароля", phone: `+992${threadId.slice("recovery-".length)}` }
    : undefined);
  const msgs = useMemo(() => messages.filter((m) => m.threadId === threadId), [messages, threadId]);
  const unread = msgs.filter((m) => !m.fromAdmin && !m.readByAdmin).length;
  const [text, setText] = useState<string>("");
  const [asPassword, setAsPassword] = useState<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const endRef = useRef<HTMLDivElement>(null);
  const markingRef = useRef<boolean>(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [msgs.length]);

  useEffect(() => {
    if (unread === 0 || markingRef.current) return;
    markingRef.current = true;
    void run("mark_thread_read", { threadId }).finally(() => {
      markingRef.current = false;
    });
  }, [unread, threadId, run]);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true);
    const ok = await run("reply_support", { threadId, text: t, secret: isRecovery && asPassword });
    setBusy(false);
    if (ok) {
      setText("");
      setAsPassword(false);
    }
  };

  return (
    <div className="panel flex h-[calc(100vh-200px)] min-h-[420px] flex-col overflow-hidden lg:h-[72vh]">
      <div className="flex items-center gap-3 border-b px-4 py-3">
        <button type="button" onClick={() => nav("/support")} className="-ml-1 rounded-full p-1.5 hover:bg-muted lg:hidden" aria-label="Назад">
          <ArrowLeft className="h-5 w-5 text-navy" />
        </button>
        <Avatar name={user?.name} size={38} />
        <div className="min-w-0 flex-1">
          {isRecovery ? (
            <span className="truncate font-semibold text-navy">🔐 Восстановление пароля</span>
          ) : (
            <Link
              to={user ? `/${user.role === "COURIER" ? "couriers" : "senders"}/${user.id}` : "#"}
              className="truncate font-semibold text-navy hover:underline"
            >
              {user?.name ?? "Пользователь"}
            </Link>
          )}
          <p className="num text-xs text-muted-foreground">{user?.phone}</p>
        </div>
        {isRecovery ? (
          <Pill tone={recoveryTicket?.status === "RESOLVED" ? "green" : recoveryTicket?.status === "OPEN" ? "blue" : "orange"}>
            {recoveryTicket?.status === "RESOLVED" ? "Решено" : recoveryTicket?.status === "OPEN" ? "В работе" : "Новое"}
          </Pill>
        ) : (
          user && <Pill tone={user.role === "COURIER" ? "blue" : "gold"}>{user.role === "COURIER" ? "Курьер" : "Отправитель"}</Pill>
        )}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto bg-muted/30 px-4 py-4">
        {msgs.map((m) => (
          <div key={m.id} className={cn("flex", m.fromAdmin ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm shadow-sm",
                m.fromAdmin ? "rounded-br-md bg-navy text-white" : "rounded-bl-md bg-card text-navy",
              )}
            >
              {m.secret && !m.consumed && <p className="mb-0.5 text-[10px] font-semibold uppercase text-gold">🔑 Пароль (скроется после входа)</p>}
              <p className="whitespace-pre-wrap break-words">{m.text}</p>
              <p className={cn("mt-0.5 text-right text-[10px]", m.fromAdmin ? "text-white/50" : "text-muted-foreground")}>
                {when(m.timestamp)}
              </p>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form onSubmit={send} className="flex items-end gap-2 border-t bg-card p-3">
        {isRecovery && (
          <label className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border bg-background px-3 py-2.5 text-xs font-medium text-navy">
            <input type="checkbox" checked={asPassword} onChange={(e) => setAsPassword(e.target.checked)} className="accent-gold" />
            🔑 Как пароль
          </label>
        )}
        <textarea
          rows={1}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send(e as unknown as FormEvent);
            }
          }}
          placeholder="Ответ..."
          className="max-h-32 min-h-[44px] flex-1 resize-none rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20"
        />
        <button
          type="submit"
          disabled={!text.trim() || busy}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gold text-navy transition active:scale-95 disabled:opacity-40"
          aria-label="Отправить"
        >
          {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
        </button>
      </form>
    </div>
  );
}
