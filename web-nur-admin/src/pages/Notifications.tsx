import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, CircleDollarSign, MessageSquare, Package, ShieldQuestion, Trash2, type LucideIcon } from "lucide-react";
import { useAdmin } from "@/lib/AdminStore";
import { ADMIN_NOTIF_LABEL, when } from "@/lib/format";
import { Empty, PageHeader } from "@/components/admin/Bits";
import { Btn } from "@/components/admin/ActionDialog";
import type { AdminNotification, AdminNotificationType } from "@/lib/types";
import { cn } from "@/lib/utils";

const ICON: Record<AdminNotificationType, LucideIcon> = {
  SUPPORT_COURIER: MessageSquare,
  SUPPORT_SENDER: MessageSquare,
  PAYMENT: CircleDollarSign,
  VERIFICATION: ShieldQuestion,
  ORDER_CREATED: Package,
  ORDER_TAKEN: Package,
  ORDER_CANCELLED: Package,
  ORDER_DELIVERED: Package,
  DELETE_REQUEST: Trash2,
};

function target(n: AdminNotification, senderIds: Set<string>): string {
  const id = n.targetId ?? "";
  switch (n.type) {
    case "SUPPORT_COURIER":
    case "SUPPORT_SENDER":
      return `/support/${id}`;
    case "PAYMENT":
      return "/money";
    case "VERIFICATION":
      return `/couriers/${id}`;
    case "DELETE_REQUEST":
      return senderIds.has(id) ? `/senders/${id}` : `/couriers/${id}`;
    default:
      return id ? `/orders/${id}` : "/orders";
  }
}

export default function Notifications() {
  const { adminNotifications, senders, run } = useAdmin();
  const nav = useNavigate();
  const senderIds = useMemo(() => new Set(senders.map((s) => s.id)), [senders]);
  const unread = adminNotifications.filter((n) => !n.read);

  const open = (n: AdminNotification) => {
    if (!n.read) void run("mark_notifications_read", { ids: [n.id] });
    nav(target(n, senderIds));
  };

  return (
    <div>
      <PageHeader
        title="Уведомления"
        subtitle={unread.length ? `Новых: ${unread.length}` : "Все прочитаны"}
        action={
          unread.length > 0 ? (
            <Btn
              icon={<CheckCheck className="h-4 w-4" />}
              onClick={() => void run("mark_notifications_read", { ids: unread.map((n) => n.id) }, "Готово")}
            >
              Прочитать все
            </Btn>
          ) : undefined
        }
      />
      <div className="panel overflow-hidden">
        {adminNotifications.length === 0 ? (
          <Empty icon={<Bell className="h-6 w-6" />} title="Уведомлений нет" />
        ) : (
          <ul className="divide-y">
            {adminNotifications.slice(0, 300).map((n) => {
              const Icon = ICON[n.type] ?? Bell;
              return (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => open(n)}
                    className={cn("flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/50 md:px-5", !n.read && "bg-gold-soft/40")}
                  >
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                        n.read ? "bg-muted text-muted-foreground" : "bg-gold text-navy",
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-navy", !n.read && "font-semibold")}>{ADMIN_NOTIF_LABEL[n.titleKey] ?? n.titleKey}</p>
                      {n.body && <p className="truncate text-sm text-muted-foreground">{n.body}</p>}
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">{when(n.timestamp)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
