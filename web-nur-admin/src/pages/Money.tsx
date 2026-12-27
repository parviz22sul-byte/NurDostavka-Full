import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ImageOff, Receipt, Wallet, X } from "lucide-react";
import { useAdmin } from "@/lib/AdminStore";
import { money, when } from "@/lib/format";
import { Avatar, Chips, Empty, PageHeader, PaymentPill } from "@/components/admin/Bits";
import { ActionDialog, Btn } from "@/components/admin/ActionDialog";
import type { TopUp } from "@/lib/types";

type Tab = "pending" | "debts" | "history" | "transactions";

export default function Money() {
  const { topUps, couriers, transactions, usersById, run } = useAdmin();
  const [tab, setTab] = useState<Tab>("pending");
  const [approve, setApprove] = useState<TopUp | null>(null);
  const [reject, setReject] = useState<TopUp | null>(null);

  const pending = useMemo(() => topUps.filter((t) => t.status === "PENDING"), [topUps]);
  const reviewed = useMemo(() => topUps.filter((t) => t.status !== "PENDING"), [topUps]);
  const debtors = useMemo(
    () => couriers.filter((c) => Number(c.debt ?? 0) > 0).sort((a, b) => Number(b.debt) - Number(a.debt)),
    [couriers],
  );
  const totalDebt = debtors.reduce((s, c) => s + Number(c.debt ?? 0), 0);
  const pendingSum = pending.reduce((s, t) => s + Number(t.amount ?? 0), 0);

  return (
    <div>
      <PageHeader title="Деньги" subtitle="Пополнения, долги курьеров и транзакции" />

      <div className="mb-5 grid grid-cols-2 gap-3 md:max-w-xl">
        <div className="panel p-4">
          <p className="text-sm text-muted-foreground">Ждут проверки</p>
          <p className="num mt-1 font-display text-xl font-semibold text-navy">{money(pendingSum)}</p>
          <p className="text-xs text-muted-foreground">{pending.length} пополн.</p>
        </div>
        <div className="panel p-4">
          <p className="text-sm text-muted-foreground">Долг курьеров</p>
          <p className="num mt-1 font-display text-xl font-semibold text-navy">{money(totalDebt)}</p>
          <p className="text-xs text-muted-foreground">{debtors.length} курьер.</p>
        </div>
      </div>

      <div className="mb-4">
        <Chips<Tab>
          value={tab}
          onChange={setTab}
          options={[
            { value: "pending", label: "На проверке", count: pending.length },
            { value: "debts", label: "Долги", count: debtors.length },
            { value: "history", label: "Проверенные" },
            { value: "transactions", label: "Транзакции" },
          ]}
        />
      </div>

      {tab === "pending" &&
        (pending.length === 0 ? (
          <div className="panel">
            <Empty icon={<Check className="h-6 w-6" />} title="Все пополнения проверены" text="Новые заявки курьеров появятся здесь" />
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {pending.map((t) => {
              const c = usersById.get(t.courierId);
              return (
                <div key={t.id} className="panel p-4 ring-2 ring-gold/40 animate-rise">
                  <div className="flex items-center gap-3">
                    <Avatar name={t.courierName} size={42} />
                    <div className="min-w-0 flex-1">
                      <Link to={`/couriers/${t.courierId}`} className="truncate font-semibold text-navy hover:underline">
                        {t.courierName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{when(t.timestamp)}</p>
                    </div>
                    <p className="num font-display text-2xl font-semibold text-navy">{money(t.amount)}</p>
                  </div>
                  <div className="mt-3 flex items-center justify-between rounded-xl bg-muted/60 px-3 py-2 text-sm">
                    <span className="text-muted-foreground">Текущий долг</span>
                    <b className="num text-navy">{money(c?.debt)}</b>
                  </div>
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <ImageOff className="h-3.5 w-3.5" />
                    {t.proofUrl ? "Чек приложен (на телефоне курьера)" : "Чек не приложен"}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <div className="flex-1">
                      <Btn variant="gold" icon={<Check className="h-4 w-4" />} onClick={() => setApprove(t)}>
                        Подтвердить
                      </Btn>
                    </div>
                    <Btn variant="danger" icon={<X className="h-4 w-4" />} onClick={() => setReject(t)}>
                      Отклонить
                    </Btn>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

      {tab === "debts" && (
        <div className="panel overflow-hidden">
          {debtors.length === 0 ? (
            <Empty icon={<Wallet className="h-6 w-6" />} title="Долгов нет" />
          ) : (
            <ul className="divide-y">
              {debtors.map((c) => (
                <li key={c.id}>
                  <Link to={`/couriers/${c.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-muted/50">
                    <Avatar name={c.name} online={!!c.online} size={38} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-navy">{c.name}</p>
                      <p className="num text-xs text-muted-foreground">{c.phone}</p>
                    </div>
                    <p className="num font-semibold text-warning">{money(c.debt)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "history" && (
        <div className="panel overflow-hidden">
          {reviewed.length === 0 ? (
            <Empty icon={<Receipt className="h-6 w-6" />} title="Пока пусто" />
          ) : (
            <ul className="divide-y">
              {reviewed.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-navy">{t.courierName}</p>
                    <p className="text-xs text-muted-foreground">
                      {when(t.reviewedAt ?? t.timestamp)}
                      {t.rejectionReason ? ` · ${t.rejectionReason}` : ""}
                    </p>
                  </div>
                  <PaymentPill s={t.status} />
                  <p className="num w-24 text-right font-semibold text-navy">
                    {money(t.status === "APPROVED" ? t.approvedAmount || t.amount : t.amount)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "transactions" && (
        <div className="panel overflow-hidden">
          {transactions.length === 0 ? (
            <Empty icon={<Receipt className="h-6 w-6" />} title="Транзакций нет" />
          ) : (
            <ul className="divide-y">
              {transactions.slice(0, 200).map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-navy">{usersById.get(t.courierId)?.name ?? "Курьер"}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.description || t.type} · {when(t.timestamp)}
                    </p>
                  </div>
                  <span
                    className={
                      t.type === "TOPUP"
                        ? "num font-semibold text-success"
                        : t.type === "REJECTED"
                          ? "num text-muted-foreground line-through"
                          : "num font-semibold text-destructive"
                    }
                  >
                    {t.type === "COMMISSION" ? "−" : "+"}
                    {money(t.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ActionDialog
        open={!!approve}
        onOpenChange={(v) => !v && setApprove(null)}
        title="Подтвердить пополнение"
        description="Сначала гасится долг курьера, остаток идёт на баланс."
        fields={[{ key: "amount", label: "Сумма, сомони", type: "number", initial: String(approve?.amount ?? ""), required: true }]}
        confirmLabel="Подтвердить"
        onConfirm={(v) =>
          run("approve_topup", { topUpId: approve?.id, approvedAmount: Number(v.amount) || approve?.amount }, "Пополнение подтверждено")
        }
      />
      <ActionDialog
        open={!!reject}
        onOpenChange={(v) => !v && setReject(null)}
        title="Отклонить пополнение"
        fields={[{ key: "reason", label: "Причина (увидит курьер)", multiline: true, placeholder: "Например: платёж не поступил" }]}
        confirmLabel="Отклонить"
        danger
        onConfirm={(v) => run("reject_topup", { topUpId: reject?.id, reason: v.reason }, "Пополнение отклонено")}
      />
    </div>
  );
}
