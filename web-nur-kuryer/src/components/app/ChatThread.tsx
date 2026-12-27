import { useEffect, useRef, useState, type FormEvent } from "react";
import { SendHorizonal } from "lucide-react";
import { cn } from "@/lib/utils";
import { clock } from "@/lib/format";

export interface ChatItem {
  id: string;
  mine: boolean;
  text: string;
  timestamp: number;
  author?: string;
}

export function ChatThread({
  items,
  onSend,
  placeholder = "Сообщение…",
  emptyText,
  className,
}: {
  items: ChatItem[];
  onSend: (text: string) => void;
  placeholder?: string;
  emptyText?: string;
  className?: string;
}) {
  const [text, setText] = useState<string>("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [items.length]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    onSend(t);
    setText("");
  };

  return (
    <div className={cn("flex flex-col", className)}>
      <div className="flex-1 space-y-2 px-1 py-2">
        {items.length === 0 && emptyText ? (
          <p className="py-8 text-center text-sm text-muted-foreground">{emptyText}</p>
        ) : null}
        {items.map((m) => (
          <div key={m.id} className={cn("flex animate-rise", m.mine ? "justify-end" : "justify-start")}>
            <div
              className={cn(
                "max-w-[80%] rounded-[20px] px-3.5 py-2 text-[15px] leading-snug shadow-sm",
                m.mine ? "rounded-br-md bg-navy text-white" : "rounded-bl-md bg-card text-foreground",
              )}
            >
              {m.author && !m.mine ? <p className="mb-0.5 text-[11px] font-semibold text-gold-deep">{m.author}</p> : null}
              <p className="whitespace-pre-wrap break-words">{m.text}</p>
              <p className={cn("mt-0.5 text-right text-[10px]", m.mine ? "text-white/55" : "text-muted-foreground")}>
                {clock(m.timestamp)}
              </p>
            </div>
          </div>
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} className="sticky bottom-0 flex items-end gap-2 bg-background/90 py-2 backdrop-blur">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              submit(e);
            }
          }}
          rows={1}
          placeholder={placeholder}
          className="max-h-32 min-h-[48px] flex-1 resize-none rounded-3xl border border-input bg-card px-4 py-3 text-[16px] outline-none focus:border-gold"
        />
        <button
          type="submit"
          aria-label="Отправить"
          disabled={!text.trim()}
          className="press gold-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-full disabled:opacity-40"
        >
          <SendHorizonal className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
}
