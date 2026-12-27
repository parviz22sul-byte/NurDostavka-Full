import { inputClass } from "./Shell";
import { cn } from "@/lib/utils";

/** Tajik phone input: fixed +992 prefix, 9 digits, formatted as "90 123 45 67". */
export function PhoneField({
  value,
  onChange,
  autoFocus,
  id,
}: {
  value: string;
  onChange: (digits: string) => void;
  autoFocus?: boolean;
  id?: string;
}) {
  const d = value;
  const formatted = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean).join(" ");
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[16px] font-medium text-foreground">
        🇹🇯 +992
      </span>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="tel-national"
        autoFocus={autoFocus}
        value={formatted}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 9))}
        placeholder="90 123 45 67"
        className={cn(inputClass, "pl-[92px] font-medium tracking-wide")}
      />
    </div>
  );
}
