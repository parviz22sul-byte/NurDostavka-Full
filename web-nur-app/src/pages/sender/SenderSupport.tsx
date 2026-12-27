import { SupportChat } from "@/components/app/SupportChat";
import { useSender } from "./SenderLayout";

export default function SenderSupport() {
  const { user } = useSender();
  return <SupportChat user={user} />;
}
