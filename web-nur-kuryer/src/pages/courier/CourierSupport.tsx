import { SupportChat } from "@/components/app/SupportChat";
import { useCourier } from "./CourierLayout";

export default function CourierSupport() {
  const { user } = useCourier();
  return <SupportChat user={user} />;
}
