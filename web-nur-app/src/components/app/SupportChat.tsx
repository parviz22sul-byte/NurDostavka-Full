import { useEffect, useMemo } from "react";
import { Headset } from "lucide-react";
import { ChatThread } from "./ChatThread";
import { Screen, TopBar } from "./Shell";
import { sendSupport } from "@/lib/actions";
import { useSupportMessages } from "@/lib/useCloud";
import type { User } from "@/lib/types";

/** Support chat with the admin — same `messages` thread (threadId = userId) the phone apps use. */
export function SupportChat({ user }: { user: User }) {
  const all = useSupportMessages();
  const items = useMemo(
    () =>
      all
        .filter((m) => m.threadId === user.id)
        .sort((a, b) => a.timestamp - b.timestamp)
        .map((m) => ({ id: m.id, mine: !m.fromAdmin, text: m.text, timestamp: m.timestamp, author: m.fromAdmin ? "Поддержка" : undefined })),
    [all, user.id],
  );

  useEffect(() => {
    try {
      localStorage.setItem(`nur.supportSeen.${user.id}`, String(Date.now()));
    } catch {
      // ignore
    }
  }, [items.length, user.id]);

  return (
    <>
      <TopBar title="Поддержка" />
      <Screen className="flex flex-col pb-2">
        <div className="mb-2 flex items-center gap-3 rounded-2xl bg-gold-soft p-3.5">
          <Headset className="h-6 w-6 shrink-0 text-gold-deep" />
          <p className="text-sm">Напишите нам — администратор ответит здесь же.</p>
        </div>
        <ChatThread className="flex-1" items={items} onSend={(t) => sendSupport(user, t)} emptyText="Сообщений пока нет" />
      </Screen>
    </>
  );
}
