import { useMemo } from "react";
import { Hourglass, TrendingUp, Wallet } from "lucide-react";
import { Screen, SectionTitle, TopBar } from "@/components/app/Shell";
import { money, orderPrice } from "@/lib/format";
import { useOrderSettings, useOrders, useNow } from "@/lib/useCloud";
import { useCourier } from "./CourierLayout";

const DAY = 24 * 60 * 60 * 1000;

/** Courier earnings screen — web port of CourierStatisticsScreen. */
export default function CourierStats() {
  const { user } = useCourier();
  const orders = useOrders();
  const settings = useOrderSettings();
  const now = useNow(60000);

  const stats = useMemo(() => {
    const completed = orders.filter((o) => o.courierId === user.id && o.status === "COMPLETED");
    const incomeOf = (list: typeof completed): number =>
      list.reduce((sum, o) => sum + orderPrice(o, settings), 0);
    const totalEarnings = incomeOf(completed);
    const totalCommission = completed.length * settings.commission;
    const day = completed.filter((o) => (o.completedAt ?? 0) >= now - DAY);
    const week = completed.filter((o) => (o.completedAt ?? 0) >= now - 7 * DAY);
    const month = completed.filter((o) => (o.completedAt ?? 0) >= now - 30 * DAY);
    return {
      count: completed.length,
      totalEarnings,
      totalCommission,
      net: totalEarnings - totalCommission,
      dayIncome: incomeOf(day) - day.length * settings.commission,
      weekIncome: incomeOf(week) - week.length * settings.commission,
      monthIncome: incomeOf(month) - month.length * settings.commission,
    };
  }, [orders, user.id, settings, now]);

  const cell = (label: string, value: string, Icon: typeof Wallet) => (
    <div className="card-soft flex flex-col items-center gap-1 p-4">
      <Icon className="mb-1 h-5 w-5 text-gold-deep" />
      <span className="font-display text-lg font-semibold leading-none">{value}</span>
      <span className="text-center text-xs text-muted-foreground">{label}</span>
    </div>
  );

  return (
    <>
      <TopBar title="Статистика" back="/courier/profile" />
      <Screen className="space-y-5">
        <div className="card-soft grid grid-cols-3 gap-2 p-4">
          <div className="text-center">
            <p className="font-display text-lg font-semibold text-success">{money(stats.totalEarnings)}</p>
            <p className="text-xs text-muted-foreground">Доход</p>
          </div>
          <div className="text-center">
            <p className="font-display text-lg font-semibold text-destructive">{money(stats.totalCommission)}</p>
            <p className="text-xs text-muted-foreground">Комиссия</p>
          </div>
          <div className="text-center">
            <p className="font-display text-lg font-semibold text-gold-deep">{money(stats.net)}</p>
            <p className="text-xs text-muted-foreground">Чистыми</p>
          </div>
        </div>

        <SectionTitle>Заработок по периодам</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          {cell("За день", money(stats.dayIncome), TrendingUp)}
          {cell("За неделю", money(stats.weekIncome), TrendingUp)}
          {cell("За месяц", money(stats.monthIncome), TrendingUp)}
          {cell("Доставок всего", String(stats.count), Hourglass)}
        </div>

        <p className="px-1 text-xs text-muted-foreground">
          Комиссия списывается за каждый доставленный заказ — как в приложении.
        </p>
      </Screen>
    </>
  );
}
