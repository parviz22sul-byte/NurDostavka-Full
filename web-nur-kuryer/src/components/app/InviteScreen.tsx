import { useState } from "react";
import { Share2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { PrimaryButton, Screen, TopBar } from "@/components/app/Shell";
import { SENDER_SITE_URL } from "@/lib/sites";

const TEXT = `Отправляйте посылки и документы по Душанбе с «Нур Доставка» — курьер приедет за минуты. ${SENDER_SITE_URL}`;

/** Share-the-service screen — web port of InviteFriendScreen, fully working via the share sheet. */
export function InviteScreen({ back }: { back: string }) {
  const [busy, setBusy] = useState<boolean>(false);

  const share = async () => {
    setBusy(true);
    try {
      if (navigator.share) {
        await navigator.share({ title: "Нур Доставка", text: TEXT });
      } else {
        await navigator.clipboard.writeText(TEXT);
        toast.success("Текст приглашения скопирован");
      }
    } catch {
      // the share sheet was closed — not an error
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar title="Пригласить друга" back={back} />
      <Screen className="flex flex-col items-center justify-center pb-24 text-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gold-soft">
          <UserPlus className="h-11 w-11 text-gold-deep" />
        </div>
        <h2 className="mt-6 font-display text-xl font-semibold">Пригласите друга</h2>
        <p className="mt-2 max-w-[300px] text-[15px] leading-relaxed text-muted-foreground">
          Расскажите друзьям про «Нур Доставка» — отправить посылку по городу можно за минуту.
        </p>
        <div className="mt-8 w-full">
          <PrimaryButton onClick={share} disabled={busy}>
            <Share2 className="h-5 w-5" /> Поделиться
          </PrimaryButton>
        </div>
      </Screen>
    </>
  );
}
