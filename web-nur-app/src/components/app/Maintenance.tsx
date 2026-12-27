import { Wrench } from "lucide-react";
import { AppFrame } from "./Shell";

const MESSAGES: Record<number, string> = {
  1: "Идут технические работы. Скоро всё заработает — спасибо за терпение!",
  2: "Мы обновляем сервис. Пожалуйста, зайдите чуть позже.",
  3: "Сервис временно недоступен. Попробуйте через несколько минут.",
};

/** Shown while the admin has the maintenance switch on in the web panel. */
export function Maintenance({ message }: { message: number }) {
  return (
    <AppFrame className="night text-white">
      <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
        <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-gold/15">
          <Wrench className="h-10 w-10 text-gold" />
        </div>
        <h1 className="font-display text-2xl font-semibold">Технические работы</h1>
        <p className="mt-3 text-white/70">{MESSAGES[message] ?? MESSAGES[1]}</p>
      </div>
    </AppFrame>
  );
}
