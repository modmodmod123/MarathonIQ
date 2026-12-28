"use client";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

const control = "w-full rounded-md border border-muted bg-transparent text-ink text-base placeholder:text-muted transition-colors hover:border-soft focus:border-brand focus:outline-none focus-visible:outline-none focus:ring-2 focus:ring-brand/30 disabled:opacity-45 disabled:hover:border-muted aria-invalid:border-error";

export function Input({ className, suffix, ...props }: ComponentProps<"input"> & { suffix?: string }) {
  const input = <input className={cn(control, "h-12 px-3.5", suffix && "pr-14", className)} {...props} />;
  if (!suffix) return input;
  return <span className="relative block">{input}<span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-soft" aria-hidden>{suffix}</span></span>;
}
export const Textarea = ({ className, ...props }: ComponentProps<"textarea">) => <textarea className={cn(control, "min-h-24 px-3.5 py-2.5", className)} {...props} />;
export const Select = ({ className, children, ...props }: ComponentProps<"select">) => (
  <select className={cn(control, "h-12 appearance-none [&>option]:bg-elevated [background-image:url('data:image/svg+xml,%3Csvg%20xmlns=%22http://www.w3.org/2000/svg%22%20width=%2216%22%20height=%2216%22%20fill=%22none%22%20stroke=%22%23A7B2AC%22%20stroke-width=%222%22%3E%3Cpath%20d=%22m4%206%204%204%204-4%22/%3E%3C/svg%3E')] bg-[length:16px] bg-[right_12px_center] bg-no-repeat pr-10 pl-3.5", className)} {...props}>{children}</select>
);

export interface FieldProps { label: string; hint?: ReactNode; error?: string; optional?: boolean; className?: string; children: (a: { id: string; "aria-invalid": true | undefined; "aria-describedby": string | undefined }) => ReactNode }
/** Wires a label, hint and error message to whichever control it wraps. */
export function Field({ label, hint, error, optional, className, children }: FieldProps) {
  const id = useId();
  const described = [hint && `${id}-h`, error && `${id}-e`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-2 block text-sm font-semibold">{label}{optional && <span className="font-normal text-soft"> (optional)</span>}</label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": described })}
      {hint && <p id={`${id}-h`} className="mt-1.5 text-sm text-soft">{hint}</p>}
      {error && <p id={`${id}-e`} role="alert" className="mt-1.5 text-sm text-error">{error}</p>}
    </div>
  );
}

interface Option { value: string; label: string; hint?: string }
/** Radio group shown as large touch targets. */
export function Choices({ legend, name, options, value, onChange, error, columns = 2, optional }: { legend: string; name: string; options: Option[]; value: string | undefined; onChange: (v: string) => void; error?: string; columns?: 1 | 2 | 3 | 4; optional?: boolean }) {
  const id = useId();
  return (
    <fieldset aria-describedby={error ? `${id}-e` : undefined}>
      <legend className="mb-2 text-sm font-semibold">{legend}{optional && <span className="font-normal text-soft"> (optional)</span>}</legend>
      <div className={cn("grid gap-2", { 1: "", 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "grid-cols-2 sm:grid-cols-4" }[columns])}>
        {options.map((o) => (
          <label key={o.value} className="flex min-h-12 items-start gap-3 rounded-md border border-muted px-3.5 py-2.5 transition-colors hover:border-ink has-checked:border-brand has-checked:bg-brand/8 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="mt-1 size-4 shrink-0 accent-brand focus:outline-none" />
            <span><span className="block font-semibold">{o.label}</span>{o.hint && <span className="mt-0.5 block text-sm text-soft">{o.hint}</span>}</span>
          </label>
        ))}
      </div>
      {error && <p id={`${id}-e`} role="alert" className="mt-1.5 text-sm text-error">{error}</p>}
    </fieldset>
  );
}
/** One-tap 1 to 5 scale. Tapping the selected value clears it, because every question can be skipped. */
export function Scale({ legend, name, low, high, value, onChange }: { legend: string; name: string; low: string; high: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <fieldset>
      <legend className="mb-2.5 text-[15px] font-semibold">{legend}</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="figure flex h-12 items-center justify-center rounded-md border border-muted text-xl transition-colors hover:border-ink has-checked:border-brand has-checked:bg-brand has-checked:text-on-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
            <input type="radio" name={name} value={n} checked={value === n} onChange={() => onChange(n)} onClick={() => value === n && onChange(null)} className="sr-only" aria-label={`${n}${n === 1 ? `, ${low}` : n === 5 ? `, ${high}` : ""}`} />
            {n}
          </label>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-sm text-soft" aria-hidden><span>{low}</span><span>{high}</span></div>
    </fieldset>
  );
}
export function Checkbox({ label, hint, error, className, ...props }: ComponentProps<"input"> & { label: ReactNode; hint?: ReactNode; error?: string }) {
  const id = useId();
  return (
    <div className={className}>
      <label className="flex items-start gap-3 py-1">
        <input type="checkbox" className="mt-0.5 size-5 shrink-0 rounded-sm accent-brand" aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-e` : undefined} {...props} />
        <span className="text-[15px]">{label}{hint && <span className="mt-0.5 block text-sm text-soft">{hint}</span>}</span>
      </label>
      {error && <p id={`${id}-e`} role="alert" className="mt-1 text-sm text-error">{error}</p>}
    </div>
  );
}
export function FormMessage({ result }: { result: { ok: boolean; message?: string } | null | undefined }) {
  if (!result?.message) return null;
  return <p role={result.ok ? "status" : "alert"} className={cn("rounded-md border px-3.5 py-2.5 text-[15px]", result.ok ? "border-success/40 bg-success/10" : "border-error/40 bg-error/10")}>{result.message}</p>;
}
