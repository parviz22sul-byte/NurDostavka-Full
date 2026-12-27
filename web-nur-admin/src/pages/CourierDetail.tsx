import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Ban, Check, ImageOff, LockOpen, MessageSquare, Pencil, Star, Trash2, X, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { useAdmin } from "@/lib/AdminStore";
import { DONE_STATUSES, isBlocked, money, orderPrice, tariffLabel, when } from "@/lib/format";
import { Avatar, Empty, Field, Pill, StatusPill, VerificationPill } from "@/components/admin/Bits";
import { ActionDialog, Btn } from "@/components/admin/ActionDialog";

type DialogKind = null | "approve" | "reject" | "block" | "unblock" | "edit" | "delete" | "password";

/** Photo stored in the private courier-docs bucket, resolved through a signed URL. */
function BotDoc({ path, label }: { path: string; label: string }) {
  const { session } = useAdmin();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    (async () => {
      if (!session) return;
      const res = await api.op(session.token, "get_photo_url", { path });
      if (alive && res.ok && res.url) setUrl(res.url);
    })();
    return () => {
      alive = false;
    };
  }, [path, session]);

  if (!url) return <div className="h-44 animate-pulse rounded-xl border bg-muted/40" />;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="group block overflow-hidden rounded-xl border bg-muted/40 transition hover:shadow-md">
      <img src={url} alt={label} loading="lazy" className="h-44 w-full object-cover transition group-hover:scale-[1.02]" />
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">{label}</p>
    </a>
  );
}

/** Courier or sender profile — the same screen handles both roles. */
export default function CourierDetail() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const { usersById, orders, transactions, run, orderSettings, session, refresh: refreshData } = useAdmin();
  const [dialog, setDialog] = useState<DialogKind>(null);
  const user = usersById.get(id);
  const isCourier = user?.role === "COURIER";

  const userOrders = useMemo(
    () => orders.filter((o) => !o.deleted && (isCourier ? o.courierId === id : o.senderId === id)),
    [orders, id, isCourier],
  );
  const userTx = useMemo(() => transactions.filter((t) => t.courierId === id).slice(0, 15), [transactions, id]);
  const delivered = userOrders.filter((o) => DONE_STATUSES.includes(o.status));

  if (!user) {
    return (
      <div className="panel">
        <Empty icon={<X className="h-6 w-6" />} title="Пользователь не найден" text="Возможно, аккаунт удалён" />
      </div>
    );
  }

  const blocked = isBlocked(user);
  const close = (v: boolean) => !v && setDialog(null);

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => nav(-1)} className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-navy">
        <ArrowLeft className="h-4 w-4" /> Назад
      </button>

      <div className="panel overflow-hidden animate-rise">
        <div className="navy-grain flex items-center gap-4 px-5 py-6 text-white md:px-6">
          <Avatar name={user.name} online={isCourier ? !!user.online : undefined} size={64} />
          <div className="min-w-0 flex-1">
            <p className="text-sm text-white/60">{isCourier ? "Курьер" : "Отправитель"}</p>
            <p className="truncate font-display text-xl font-semibold">{user.name || "Без имени"}</p>
            <a href={`tel:${user.phone}`} className="num text-sm text-gold hover:underline">
              {user.phone}
            </a>
          </div>
          {isCourier && (
            <div className="hidden text-right sm:block">
              <p className="flex items-center justify-end gap-1 font-display text-2xl font-semibold">
                <Star className="h-5 w-5 fill-gold text-gold" />
                <span className="num">{Number(user.rating ?? 5).toFixed(1)}</span>
              </p>
              <p className="text-sm text-white/60">рейтинг</p>
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 px-5 py-3 md:px-6">
          {isCourier && <VerificationPill v={user.verification} />}
          {blocked && <Pill tone="red">Заблокирован до {when(user.blockedUntil)}</Pill>}
          {user.deletionRequestedAt && <Pill tone="red">Просит удалить аккаунт</Pill>}
          {isCourier && <span className="text-sm text-muted-foreground">{user.online ? "Сейчас на линии" : `Был(а) ${when(user.lastActiveAt)}`}</span>}
        </div>
        <div className="flex flex-wrap gap-2 border-t px-5 py-4 md:px-6">
          {isCourier && user.verification === "PENDING" && (
            <>
              <Btn variant="gold" icon={<Check className="h-4 w-4" />} onClick={() => setDialog("approve")}>
                Одобрить верификацию
              </Btn>
              <Btn variant="danger" icon={<X className="h-4 w-4" />} onClick={() => setDialog("reject")}>
                Отклонить
              </Btn>
            </>
          )}
          {isCourier &&
            (blocked ? (
              <Btn icon={<LockOpen className="h-4 w-4" />} onClick={() => setDialog("unblock")}>
                Разблокировать
              </Btn>
            ) : (
              <Btn variant="danger" icon={<Ban className="h-4 w-4" />} onClick={() => setDialog("block")}>
                Заблокировать
              </Btn>
            ))}
          {isCourier && (
            <Btn icon={<KeyRound className="h-4 w-4" />} onClick={() => setDialog("password")}>
              🔑 Сгенерировать новый пароль
            </Btn>
          )}
          <Link
            to={`/support/${user.id}`}
            className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold text-navy transition hover:bg-muted active:scale-[0.97]"
          >
            <MessageSquare className="h-4 w-4" /> Написать
          </Link>
          <Btn icon={<Pencil className="h-4 w-4" />} onClick={() => setDialog("edit")}>
            Изменить
          </Btn>
          {user.deletionRequestedAt && (
            <Btn variant="danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => setDialog("delete")}>
              Удалить аккаунт
            </Btn>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          {isCourier && (
            <div className="grid grid-cols-2 gap-3">
              <div className="panel p-4">
                <p className="text-sm text-muted-foreground">Баланс</p>
                <p className="num mt-1 font-display text-xl font-semibold text-navy">{money(user.balance)}</p>
              </div>
              <div className={Number(user.debt ?? 0) > 0 ? "panel p-4 ring-2 ring-warning/40" : "panel p-4"}>
                <p className="text-sm text-muted-foreground">Долг</p>
                <p className="num mt-1 font-display text-xl font-semibold text-navy">{money(user.debt)}</p>
              </div>
            </div>
          )}
          <section className="panel px-5 py-3">
            <Field label={isCourier ? "Доставлено" : "Заказов"}>
              <span className="num">{isCourier ? delivered.length : userOrders.length}</span>
            </Field>
            {isCourier && user.courierCode && <Field label="ID курьера">{user.courierCode}</Field>}
            {isCourier && <Field label="Транспорт">{tariffLabel(user.transportType ?? "WALK")}</Field>}
            {user.age ? <Field label="Возраст">{user.age}</Field> : null}
            {user.address && <Field label="Адрес">{user.address}</Field>}
            {user.workPhone && <Field label="Рабочий телефон">{user.workPhone}</Field>}
            {user.whatsapp && <Field label="WhatsApp">{user.whatsapp}</Field>}
            {user.telegram && <Field label="Telegram">{user.telegram}</Field>}
            <Field label="Язык">{(user.language ?? "RU").toUpperCase()}</Field>
            {user.offerAcceptedAt && <Field label="Оферта принята">{when(user.offerAcceptedAt)}</Field>}
            {user.blockReason && blocked && <Field label="Причина блокировки">{user.blockReason}</Field>}
            {user.verificationRejectionReason && user.verification === "REJECTED" && (
              <Field label="Причина отказа">{user.verificationRejectionReason}</Field>
            )}
          </section>
          {isCourier && user.verification !== "NOT_STARTED" && (
            <section className="panel p-5">
              <p className="mb-2 text-xs uppercase tracking-wide text-muted-foreground">Документы</p>
              <p className="text-sm text-navy">Отправлены {when(user.verificationSubmittedAt)}</p>
              {(() => {
                const docs = [
                  { url: user.docPassportFront, label: "Паспорт — лицевая сторона (бот)" },
                  { url: user.docPassportBack, label: "Паспорт — прописка (бот)" },
                  { url: user.docSelfie, label: "Селфи с паспортом (бот)" },
                  ...(user.docTransport ?? []).map((p, i) => ({ url: p, label: `Транспорт ${i + 1} (бот)` })),
                  { url: user.passportFrontUrl, label: "Паспорт — лицевая сторона" },
                  { url: user.passportBackUrl, label: "Паспорт — обратная сторона" },
                  { url: user.selfieWithPassportUrl, label: "Селфи с паспортом" },
                ].filter((d) => !!d.url);
                if (docs.length === 0) {
                  return (
                    <div className="mt-3 flex items-center gap-2 rounded-xl bg-muted/60 p-3 text-sm text-muted-foreground">
                      <ImageOff className="h-4 w-4 shrink-0" />
                      Фотографии не приложены (заявка подана из старой версии приложения)
                    </div>
                  );
                }
                return (
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    {docs.map((d) =>
                      d.url!.startsWith("http") ? (
                        <a
                          key={d.label}
                          href={d.url!}
                          target="_blank"
                          rel="noreferrer"
                          className="group block overflow-hidden rounded-xl border bg-muted/40 transition hover:shadow-md"
                        >
                          <img src={d.url!} alt={d.label} loading="lazy" className="h-44 w-full object-cover transition group-hover:scale-[1.02]" />
                          <p className="border-t px-3 py-2 text-xs text-muted-foreground">{d.label}</p>
                        </a>
                      ) : (
                        <BotDoc key={d.label} path={d.url!} label={d.label} />
                      ),
                    )}
                  </div>
                );
              })()}
            </section>
          )}
        </div>

        <div className="space-y-4 lg:col-span-3">
          <section className="panel overflow-hidden">
            <p className="border-b px-5 py-4 font-semibold text-navy">Заказы</p>
            {userOrders.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted-foreground">Заказов нет</p>
            ) : (
              <ul className="max-h-[420px] divide-y overflow-y-auto">
                {userOrders.slice(0, 50).map((o) => (
                  <li key={o.id}>
                    <Link to={`/orders/${o.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/50">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="num font-semibold text-navy">№{o.number}</span>
                          <StatusPill status={o.status} />
                        </div>
                        <p className="truncate text-sm text-muted-foreground">{o.toAddress}</p>
                      </div>
                      <div className="text-right">
                        <p className="num text-sm font-semibold text-navy">{money(orderPrice(o, orderSettings))}</p>
                        <p className="text-xs text-muted-foreground">{when(o.createdAt)}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          {isCourier && (
            <section className="panel overflow-hidden">
              <p className="border-b px-5 py-4 font-semibold text-navy">Транзакции</p>
              {userTx.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-muted-foreground">Пока нет</p>
              ) : (
                <ul className="divide-y">
                  {userTx.map((t) => (
                    <li key={t.id} className="flex items-center justify-between px-5 py-3 text-sm">
                      <div>
                        <p className="font-medium text-navy">{t.description || t.type}</p>
                        <p className="text-xs text-muted-foreground">{when(t.timestamp)}</p>
                      </div>
                      <span
                        className={
                          t.type === "TOPUP" ? "num font-semibold text-success" : t.type === "REJECTED" ? "num text-muted-foreground line-through" : "num font-semibold text-destructive"
                        }
                      >
                        {t.type === "COMMISSION" ? "−" : "+"}
                        {money(t.amount)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>

      <ActionDialog
        open={dialog === "approve"}
        onOpenChange={close}
        title="Одобрить верификацию?"
        description={`${user.name} сможет брать заказы.`}
        confirmLabel="Одобрить"
        onConfirm={() => run("approve_verification", { courierId: user.id }, "Верификация одобрена")}
      />
      <ActionDialog
        open={dialog === "reject"}
        onOpenChange={close}
        title="Отклонить верификацию"
        fields={[{ key: "reason", label: "Причина (увидит курьер)", multiline: true, placeholder: "Например: фото паспорта нечёткое" }]}
        confirmLabel="Отклонить"
        danger
        onConfirm={(v) => run("reject_verification", { courierId: user.id, reason: v.reason }, "Верификация отклонена")}
      />
      <ActionDialog
        open={dialog === "block"}
        onOpenChange={close}
        title={`Заблокировать ${user.name}?`}
        description="Курьер не сможет выходить на линию до окончания срока."
        fields={[
          { key: "hours", label: "Срок в часах (24 = сутки, 168 = неделя)", type: "number", initial: "24", required: true },
          { key: "reason", label: "Причина", multiline: true },
        ]}
        confirmLabel="Заблокировать"
        danger
        onConfirm={(v) => run("block_courier", { courierId: user.id, hours: Number(v.hours) || 24, reason: v.reason }, "Курьер заблокирован")}
      />
      <ActionDialog
        open={dialog === "unblock"}
        onOpenChange={close}
        title="Разблокировать курьера?"
        confirmLabel="Разблокировать"
        onConfirm={() => run("unblock_courier", { courierId: user.id }, "Курьер разблокирован")}
      />
      <ActionDialog
        open={dialog === "edit"}
        onOpenChange={close}
        title="Изменить данные"
        fields={[
          { key: "name", label: "Имя", initial: user.name, required: true },
          { key: "whatsapp", label: "WhatsApp", initial: user.whatsapp ?? "" },
          { key: "telegram", label: "Telegram", initial: user.telegram ?? "" },
          { key: "workPhone", label: "Рабочий телефон", initial: user.workPhone ?? "" },
        ]}
        confirmLabel="Сохранить"
        onConfirm={(v) => run("update_user", { userId: user.id, ...v }, "Сохранено")}
      />
      <ActionDialog
        open={dialog === "password"}
        onOpenChange={close}
        title="Сгенерировать новый пароль?"
        description={`Старый пароль ${user.name} сразу перестанет действовать. Новый пароль придёт курьеру в бота регистрации (и будет показан здесь один раз).`}
        confirmLabel="Сгенерировать"
        danger
        onConfirm={async () => {
          if (!session) return false;
          const res = await api.op(session.token, "generate_password", { userId: user.id });
          if (!res.ok) {
            toast.error(`Не удалось: ${res.error ?? "ошибка"}`);
            return false;
          }
          toast.success(`Новый пароль: ${res.password ?? "—"} — покажите его курьеру`, { duration: 30000 });
          await refreshData();
          return true;
        }}
      />
      <ActionDialog
        open={dialog === "delete"}
        onOpenChange={close}
        title="Удалить аккаунт навсегда?"
        description="Пользователь сам попросил удалить аккаунт. Это действие нельзя отменить."
        confirmLabel="Удалить навсегда"
        danger
        onConfirm={async () => {
          const ok = await run("approve_deletion", { userId: user.id }, "Аккаунт удалён");
          if (ok) nav(isCourier ? "/couriers" : "/senders");
          return ok;
        }}
      />
    </div>
  );
}
