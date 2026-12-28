import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";

export const Card = ({ className, ...props }: ComponentProps<"section">) => <section className={cn("min-w-0 rounded-lg border bg-card p-5 sm:p-6", className)} {...props} />;
export function CardHeader({ title, action, description }: { title: string; action?: ReactNode; description?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div><h2 className="text-lg font-semibold">{title}</h2>{description && <p className="mt-0.5 text-sm text-soft">{description}</p>}</div>
      {action}
    </div>
  );
}
export function PageHeader({ title, description, children }: { title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4 sm:mb-8">
      <div className="max-w-2xl"><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>{description && <p className="mt-2 text-soft">{description}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
export function Metric({ label, value, note, className, large }: { label: string; value: ReactNode; note?: ReactNode; className?: string; large?: boolean }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-sm text-soft">{label}</dt>
      <dd className={cn("num mt-0.5 font-bold tracking-tight", large ? "text-3xl sm:text-4xl" : "text-xl")}>{value}</dd>
      {note && <dd className="mt-0.5 text-sm text-soft">{note}</dd>}
    </div>
  );
}
export function Progress({ value, label, className, tone = "lime" }: { value: number; label: string; className?: string; tone?: "lime" | "soft" }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} className={cn("h-2 overflow-hidden rounded-full bg-elevated", className)}>
      <div className={cn("h-full rounded-full", tone === "lime" ? "bg-lime" : "bg-soft")} style={{ width: `${v}%` }} />
    </div>
  );
}
export function EmptyState({ icon: Icon, title, children, action, className }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-start gap-3 rounded-lg border border-dashed p-6 sm:p-8", className)}>
      <Icon className="size-6 text-soft" aria-hidden />
      <div><h3 className="font-semibold">{title}</h3><p className="mt-1 max-w-prose text-[15px] text-soft">{children}</p></div>
      {action}
    </div>
  );
}
const NOTICE = {
  info: ["border-line bg-surface", Info, "text-soft"], success: ["border-success/40 bg-success/8", CircleCheck, "text-success"],
  warning: ["border-warning/40 bg-warning/8", TriangleAlert, "text-warning"], error: ["border-error/50 bg-error/8", CircleAlert, "text-error"],
} as const;
export function Notice({ tone = "info", title, children, action, className, ...props }: { tone?: keyof typeof NOTICE; title?: string; children?: ReactNode; action?: ReactNode; className?: string; role?: string }) {
  const [box, Icon, color] = NOTICE[tone];
  return (
    <div className={cn("flex gap-3 rounded-lg border p-4", box, className)} {...props}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", color)} aria-hidden />
      <div className="min-w-0 flex-1 text-[15px]">{title && <p className="font-semibold">{title}</p>}{children && <div className={cn("text-soft", title && "mt-0.5")}>{children}</div>}{action && <div className="mt-3 flex flex-wrap gap-2">{action}</div>}</div>
    </div>
  );
}
const TAG = { neutral: "bg-elevated text-soft", lime: "bg-lime/12 text-lime", success: "bg-success/12 text-success", warning: "bg-warning/12 text-warning", error: "bg-error/12 text-error" };
export const Tag = ({ tone = "neutral", className, ...props }: ComponentProps<"span"> & { tone?: keyof typeof TAG }) => <span className={cn("inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[13px] font-medium whitespace-nowrap", TAG[tone], className)} {...props} />;
export const Skeleton = ({ className }: { className?: string }) => <div className={cn("animate-pulse rounded-lg bg-card", className)} aria-hidden />;
export const Wordmark = ({ className }: { className?: string }) => (
  <span className={cn("inline-flex items-center gap-2.5 text-lg font-bold tracking-tight", className)}>
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden><path fill="#C6FF3D" d="M2 19h4V9H2zm6 0h4V5H8zm6 0h4v-7h-4zm6 0h2v-4h-2z" /></svg>
    Marathon IQ
  </span>
);
