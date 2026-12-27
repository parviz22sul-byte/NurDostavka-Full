import { useNavigate } from "react-router-dom";
import { Archive, BadgeCheck, BarChart3, Bike, Clock, FileText, Hash, Headset, Instagram, LogOut, Package, Phone, Send, Star, UserPlus } from "lucide-react";
import { PrimaryButton, Screen, SectionTitle } from "@/components/app/Shell";
import { MenuGroup, MenuRow, ProfileHeader } from "@/components/app/ProfileBits";
import { markOnline } from "@/lib/actions";
import { TARIFF_EMOJI, TARIFF_LABEL, prettyPhone } from "@/lib/format";
import { setSession } from "@/lib/session";
import { useSocialLinks } from "@/lib/useCloud";
import { useCourier } from "./CourierLayout";
import { SENDER_SITE_URL } from "@/lib/sites";

const VERIFY: Record<string, { label: string; cls: string }> = {
  APPROVED: { label: "Аккаунт подтверждён", cls: "bg-success/20 text-emerald-200" },
  PENDING: { label: "На проверке", cls: "bg-gold/20 text-gold" },
  REJECTED: { label: "Отклонён", cls: "bg-red-500/20 text-red-200" },
  NOT_STARTED: { label: "Не подтверждён", cls: "bg-white/10 text-white/70" },
};

export default function CourierProfile() {
  const { user } = useCourier();
  const navigate = useNavigate();
  const links = useSocialLinks();
  const v = VERIFY[user.verification ?? "NOT_STARTED"] ?? VERIFY.NOT_STARTED;
  const transport = (user.transportType ?? "WALK") as "WALK" | "MOTO" | "AUTO";

  const logout = () => {
    markOnline(user, false);
    setSession("courier", null);
    navigate("/courier/login", { replace: true });
  };

  return (
    <>
      <ProfileHeader
        name={user.name}
        subtitle={prettyPhone(user.phone)}
        badge={
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${v.cls}`}>
            <BadgeCheck className="h-3.5 w-3.5" /> {v.label}
          </span>
        }
      />
      <Screen className="space-y-4">
        <SectionTitle>Курьер</SectionTitle>
        <MenuGroup>
          {user.courierCode ? <MenuRow icon={Hash} label="ID курьера" value={user.courierCode} /> : null}
          <MenuRow icon={Bike} label="Транспорт" value={`${TARIFF_EMOJI[transport]} ${TARIFF_LABEL[transport]}`} />
          <MenuRow icon={Star} label="Рейтинг" value={(user.rating ?? 5).toFixed(1)} />
          <MenuRow icon={Phone} label="Телефон" value={prettyPhone(user.phone)} />
          {user.isBlocked && (user.blockedUntil ?? 0) > Date.now() ? (
            <MenuRow icon={Clock} label="Блокировка до" value={new Date(user.blockedUntil ?? 0).toLocaleString("ru-RU")} danger />
          ) : null}
        </MenuGroup>

        <SectionTitle>Работа</SectionTitle>
        <MenuGroup>
          <MenuRow icon={BarChart3} label="Статистика заработка" onClick={() => navigate("/courier/stats")} />
          <MenuRow icon={Archive} label="Архив заказов" onClick={() => navigate("/courier/archive")} />
        </MenuGroup>

        <SectionTitle>Помощь</SectionTitle>
        <MenuGroup>
          <MenuRow icon={UserPlus} label="Пригласить друга" onClick={() => navigate("/courier/invite")} />
          <MenuRow icon={Headset} label="Чат с поддержкой" onClick={() => navigate("/courier/support")} />
          {links.courierTelegram ? <MenuRow icon={Send} label="Telegram-канал" href={links.courierTelegram} /> : null}
          {links.courierInstagram ? <MenuRow icon={Instagram} label="Instagram" href={links.courierInstagram} /> : null}
          <MenuRow icon={Package} label="Сайт для отправителей" href={SENDER_SITE_URL} />
          <MenuRow icon={FileText} label="Политика конфиденциальности" href="https://nur-dostavka-backend.rork.app/privacy" />
        </MenuGroup>

        <PrimaryButton variant="ghost" onClick={logout}>
          <LogOut className="h-5 w-5" /> Выйти
        </PrimaryButton>
      </Screen>
    </>
  );
}
