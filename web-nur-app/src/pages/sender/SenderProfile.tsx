import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, LogOut, MessageCircle, Pencil, Phone, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { PrimaryButton, Screen, SectionTitle, inputClass } from "@/components/app/Shell";
import { MenuGroup, MenuRow, ProfileHeader } from "@/components/app/ProfileBits";
import { markOnline, updateProfile } from "@/lib/actions";
import { prettyPhone } from "@/lib/format";
import { setSession } from "@/lib/session";
import { useOrders } from "@/lib/useCloud";
import { useSender } from "./SenderLayout";

export default function SenderProfile() {
  const { user } = useSender();
  const navigate = useNavigate();
  const orders = useOrders();
  const [editing, setEditing] = useState<boolean>(false);
  const [name, setName] = useState<string>(user.name);
  const delivered = orders.filter((o) => o.senderId === user.id && (o.status === "COMPLETED" || o.status === "DELIVERED")).length;

  const logout = () => {
    markOnline(user, false);
    setSession("sender", null);
    navigate("/sender/login", { replace: true });
  };

  return (
    <>
      <ProfileHeader name={user.name} subtitle={prettyPhone(user.phone)} />
      <Screen className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="card-soft p-4">
            <p className="font-display text-2xl font-semibold">{delivered}</p>
            <p className="text-sm text-muted-foreground">доставлено</p>
          </div>
          <div className="card-soft p-4">
            <p className="font-display text-2xl font-semibold">
              {orders.filter((o) => o.senderId === user.id).length}
            </p>
            <p className="text-sm text-muted-foreground">всего заказов</p>
          </div>
        </div>

        {editing ? (
          <div className="card-soft space-y-3 p-4 animate-rise">
            <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} autoFocus />
            <div className="grid grid-cols-2 gap-2">
              <PrimaryButton variant="ghost" onClick={() => { setEditing(false); setName(user.name); }}>Отмена</PrimaryButton>
              <PrimaryButton
                disabled={name.trim().length < 2}
                onClick={() => {
                  updateProfile(user, { name: name.trim() });
                  setEditing(false);
                  toast.success("Имя сохранено");
                }}
              >
                Сохранить
              </PrimaryButton>
            </div>
          </div>
        ) : null}

        <SectionTitle>Аккаунт</SectionTitle>
        <MenuGroup>
          <MenuRow icon={Pencil} label="Имя" value={user.name} onClick={() => setEditing(true)} />
          <MenuRow icon={Phone} label="Телефон" value={prettyPhone(user.phone)} />
        </MenuGroup>

        <SectionTitle>Ещё</SectionTitle>
        <MenuGroup>
          <MenuRow icon={MessageCircle} label="Поддержка" onClick={() => navigate("/sender/support")} />
          <MenuRow icon={UserPlus} label="Пригласить друга" onClick={() => navigate("/sender/invite")} />
          <MenuRow icon={FileText} label="Политика конфиденциальности" href="https://nur-dostavka-backend.rork.app/privacy" />
          <MenuRow icon={Trash2} label="Удалить аккаунт" href="https://nur-dostavka-backend.rork.app/delete-account" danger />
        </MenuGroup>

        <PrimaryButton variant="ghost" onClick={logout}>
          <LogOut className="h-5 w-5" /> Выйти
        </PrimaryButton>
      </Screen>
    </>
  );
}
