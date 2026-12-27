import { useEffect, useState } from "react";
import { Share, SquarePlus, X } from "lucide-react";

const KEY = "nur.installHint.dismissed";

function isStandalone(): boolean {
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.("(display-mode: standalone)").matches || nav.standalone === true;
}

function isIos(): boolean {
  const ua = window.navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
}

/** iPhone tip: "Share → Add to Home Screen" turns the site into an app icon. */
export function InstallHint({ dark }: { dark?: boolean }) {
  const [show, setShow] = useState<boolean>(false);

  useEffect(() => {
    let dismissed = false;
    try {
      dismissed = localStorage.getItem(KEY) === "1";
    } catch {
      dismissed = false;
    }
    setShow(!dismissed && !isStandalone() && isIos());
  }, []);

  if (!show) return null;

  return (
    <div
      className={
        dark
          ? "relative rounded-2xl border border-white/10 bg-white/[0.06] p-4 pr-10 text-white animate-rise"
          : "card-soft relative p-4 pr-10 animate-rise"
      }
    >
      <button
        type="button"
        aria-label="Закрыть"
        onClick={() => {
          try {
            localStorage.setItem(KEY, "1");
          } catch {
            // ignore
          }
          setShow(false);
        }}
        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full opacity-60 hover:opacity-100"
      >
        <X className="h-4 w-4" />
      </button>
      <p className="text-[15px] font-semibold">Установите как приложение</p>
      <p className={dark ? "mt-1 text-sm text-white/70" : "mt-1 text-sm text-muted-foreground"}>
        Нажмите <Share className="inline h-4 w-4 -translate-y-0.5 text-gold" /> «Поделиться» внизу Safari, затем{" "}
        <SquarePlus className="inline h-4 w-4 -translate-y-0.5 text-gold" /> «На экран Домой».
      </p>
    </div>
  );
}
