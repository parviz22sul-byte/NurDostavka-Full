import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, FileText, ImageOff, KeyRound, X } from "lucide-react";
import { toast } from "sonner";
import { useAdmin } from "@/lib/AdminStore";
import { api } from "@/lib/api";
import { tariffLabel, when } from "@/lib/format";
import { Empty, PageHeader, Pill } from "@/components/admin/Bits";
import { ActionDialog, Btn, type ActionField } from "@/components/admin/ActionDialog";
import type { CourierApplication } from "@/lib/types";

const TRANSPORT_LABEL: Record<string, string> = {
  WALK: "🚶 Пешком",
  BIKE: "🚲 Велосипед",
  MOTO: "🏍 Мотоцикл",
  AUTO: "🚗 Автомобиль",
};

/** One photo from the private courier-docs bucket, loaded via a signed URL. */
function AppPhoto({ path, label }: { path: string; label: string }) {
  const { session } = useAdmin();
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setUrl(null);
    setFailed(false);
    (async () => {
      if (!session) return;
      const res = await api.op(session.token, "get_photo_url", { path });
      if (!alive) return;
      if (res.ok && res.url) setUrl(res.url);
      else setFailed(true);
    })();
    return () => {
      alive = false;
    };
  }, [path, session]);

  if (failed) {
    return (
      <div className="flex h-44 items-center justify-center gap-2 rounded-xl border bg-muted/40 text-xs text-muted-foreground">
        <ImageOff className="h-4 w-4" /> {label}: нет файла
      </div>
    );
  }
  if (!url) {
    return <div className="h-44 animate-pulse rounded-xl border bg-muted/40" />;
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-xl border bg-muted/40 transition hover:shadow-md">
      <img src={url} alt={label} className="h-44 w-full object-cover transition group-hover:scale-[1.02]" />
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">{label}</p>
    </a>
  );
}

function ApplicationCard({ app, onDecision }: { app: CourierApplication; onDecision: (kind: "approve" | "reject") => void }) {
  const photos = app.photos ?? {};
  const transportPhotos = photos.transport ?? [];
  return (
    <div className="panel overflow-hidden animate-rise">
      <div className="navy-grain flex flex-wrap items-center gap-4 px-5 py-4 text-white">
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-lg font-semibold">{app.name || "Без имени"}</p>
          <p className="num text-sm text-gold">{app.phone}</p>
        </div>
        <div className="text-right text-sm text-white/70">
          <p>{TRANSPORT_LABEL[app.transport ?? "WALK"] ?? app.transport}</p>
          <p className="text-xs">{when(app.createdAt)}</p>
        </div>
      </div>
      <div className="space-y-3 px-5 py-4">
        <div className="flex flex-wrap gap-2 text-sm text-muted-foreground">
          {app.whatsapp && <Pill tone="green">WhatsApp: {app.whatsapp}</Pill>}
          {app.tgUsername && <Pill tone="blue">@{String(app.tgUsername).replace(/^@/, "")}</Pill>}
          <Pill tone="gray">tg id: {app.tgId}</Pill>
          <Pill tone="gray">язык: {(app.lang ?? "ru").toUpperCase()}</Pill>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {photos.passportFront && <AppPhoto path={photos.passportFront} label="Паспорт — стр. 1" />}
          {photos.passportBack && <AppPhoto path={photos.passportBack} label="Паспорт — прописка" />}
          {photos.selfie && <AppPhoto path={photos.selfie} label="Селфи с паспортом" />}
          {transportPhotos.map((p, i) => (
            <AppPhoto key={p || i} path={p} label={`Транспорт ${i + 1}`} />
          ))}
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          <Btn variant="gold" icon={<Check className="h-4 w-4" />} onClick={() => onDecision("approve")}>
            Одобрить и создать аккаунт
          </Btn>
          <Btn variant="danger" icon={<X className="h-4 w-4" />} onClick={() => onDecision("reject")}>
            Отклонить
          </Btn>
        </div>
      </div>
    </div>
  );
}

const REJECT_FIELDS: ActionField[] = [
  { key: "reason", label: "Причина отказа (увидит курьер в боте)", placeholder: "Например: фото паспорта нечитаемы", multiline: true },
];

/** Courier registration applications arriving from the Telegram bot. */
export default function Applications() {
  const { applications, session, run, refresh } = useAdmin();
  const [dialog, setDialog] = useState<{ kind: "approve" | "reject"; app: CourierApplication } | null>(null);

  const pending = useMemo(() => applications.filter((a) => a.status === "PENDING"), [applications]);
  const reviewed = useMemo(() => applications.filter((a) => a.status !== "PENDING").slice(0, 30), [applications]);

  const confirm = useCallback(
    async (values: Record<string, string>): Promise<boolean> => {
      if (!dialog || !session) return false;
      const app = dialog.app;
      if (dialog.kind === "approve") {
        // approve returns the generated password — show it so the admin can pass it on too
        const res = await api.op(session.token, "approve_application", { appId: app.id });
        if (!res.ok) {
          toast.error(`Не удалось: ${res.error ?? "ошибка"}`);
          return false;
        }
        toast.success(
          `Аккаунт создан: ${res.courierCode ?? ""}. Пароль курьера: ${res.password ?? "—"} (отправлен ему в бота регистрации)`,
          { duration: 15000 },
        );
        await refresh();
      } else {
        const ok = await run("reject_application", { appId: app.id, reason: values.reason ?? "" }, "Заявка отклонена");
        if (!ok) return false;
      }
      setDialog(null);
      return true;
    },
    [dialog, session, run, refresh],
  );

  return (
    <div>
      <PageHeader title="Заявки курьеров" subtitle="Регистрации из Telegram-бота: документы, одобрение, отказ" />
      <div className="space-y-4">
        {pending.length === 0 ? (
          <div className="panel">
            <Empty icon={<FileText className="h-6 w-6" />} title="Новых заявок нет" text="Заявки появляются здесь, когда курьер завершит регистрацию в боте" />
          </div>
        ) : (
          pending.map((a) => (
            <ApplicationCard key={a.id} app={a} onDecision={(kind) => setDialog({ kind, app: a })} />
          ))
        )}

        {reviewed.length > 0 && (
          <section className="panel overflow-hidden">
            <p className="border-b px-5 py-4 font-semibold text-navy">Обработанные заявки</p>
            <ul className="divide-y">
              {reviewed.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                  <span className="font-medium text-navy">{a.name}</span>
                  <span className="num text-muted-foreground">{a.phone}</span>
                  {a.status === "APPROVED" ? (
                    <Pill tone="green">
                      <Check className="mr-1 inline h-3 w-3" />
                      Одобрена {a.courierCode ? `· ${a.courierCode}` : ""}
                    </Pill>
                  ) : (
                    <Pill tone="red">Отклонена{a.rejectReason ? `: ${a.rejectReason}` : ""}</Pill>
                  )}
                  <span className="ml-auto text-xs text-muted-foreground">{when(a.reviewedAt ?? a.createdAt)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <ActionDialog
        open={dialog !== null}
        onOpenChange={(v) => !v && setDialog(null)}
        onConfirm={confirm}
        title={dialog?.kind === "approve" ? "Одобрить заявку?" : "Отклонить заявку?"}
        confirmLabel={dialog?.kind === "approve" ? "Одобрить" : "Отклонить"}
        danger={dialog?.kind === "reject"}
        fields={dialog?.kind === "reject" ? REJECT_FIELDS : []}
      >
        {dialog?.kind === "approve" && (
          <p className="text-sm text-muted-foreground">
            Будет создан аккаунт курьера с автоматически сгенерированным 6-значным паролем. Пароль придёт курьеру в бота регистрации.
          </p>
        )}
      </ActionDialog>
    </div>
  );
}
