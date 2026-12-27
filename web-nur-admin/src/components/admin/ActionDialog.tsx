import { useEffect, useState, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

export interface ActionField {
  key: string;
  label: string;
  placeholder?: string;
  multiline?: boolean;
  type?: "text" | "number";
  initial?: string;
  required?: boolean;
}

/** Generic confirm/form dialog used for every admin action that needs input or confirmation. */
export function ActionDialog({
  open,
  onOpenChange,
  title,
  description,
  fields = [],
  confirmLabel,
  danger,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  description?: string;
  fields?: ActionField[];
  confirmLabel: string;
  danger?: boolean;
  onConfirm: (values: Record<string, string>) => Promise<boolean>;
  children?: ReactNode;
}) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<boolean>(false);

  useEffect(() => {
    if (open) setValues(Object.fromEntries(fields.map((f) => [f.key, f.initial ?? ""])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const missing = fields.some((f) => f.required && !(values[f.key] ?? "").trim());

  const submit = async () => {
    if (missing) return;
    setBusy(true);
    const ok = await onConfirm(values);
    setBusy(false);
    if (ok) onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-lg text-navy">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {children}
        <div className="space-y-3">
          {fields.map((f) => (
            <label key={f.key} className="block">
              <span className="mb-1.5 block text-sm font-medium text-navy">{f.label}</span>
              {f.multiline ? (
                <textarea
                  rows={3}
                  value={values[f.key] ?? ""}
                  placeholder={f.placeholder}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  className="w-full resize-none rounded-xl border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20"
                />
              ) : (
                <input
                  type={f.type ?? "text"}
                  inputMode={f.type === "number" ? "decimal" : undefined}
                  value={values[f.key] ?? ""}
                  placeholder={f.placeholder}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  className="h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none focus:border-gold focus:ring-4 focus:ring-gold/20"
                />
              )}
            </label>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="h-11 flex-1 rounded-xl border font-medium text-navy hover:bg-muted"
          >
            Отмена
          </button>
          <button
            type="button"
            disabled={busy || missing}
            onClick={() => void submit()}
            className={cn(
              "flex h-11 flex-1 items-center justify-center gap-2 rounded-xl font-semibold text-white transition active:scale-[0.98] disabled:opacity-50",
              danger ? "bg-destructive hover:bg-destructive/90" : "bg-navy hover:bg-navy-2",
            )}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Btn({
  children,
  onClick,
  variant = "outline",
  icon,
}: {
  children: ReactNode;
  onClick: () => void;
  variant?: "primary" | "outline" | "danger" | "gold";
  icon?: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.97]",
        variant === "primary" && "bg-navy text-white hover:bg-navy-2",
        variant === "gold" && "bg-gold text-navy hover:brightness-105",
        variant === "outline" && "border bg-card text-navy hover:bg-muted",
        variant === "danger" && "border border-destructive/30 bg-danger-soft text-destructive hover:bg-destructive hover:text-white",
      )}
    >
      {icon}
      {children}
    </button>
  );
}
