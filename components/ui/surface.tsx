import { CircleAlert, CircleCheck, Info, TriangleAlert, type LucideIcon } from "lucide-react";
import { Fragment, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";

/** An open section under a hairline. Space does the grouping, so a page is not a wall of boxes. */
export const Card = ({ className, ...props }: ComponentProps<"section">) => <section className={cn("min-w-0 border-t border-muted/60 pt-5 sm:pt-6", className)} {...props} />;
export function CardHeader({ title, action, description }: { title: string; action?: ReactNode; description?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-4">
      <div><h2 className="title text-xl">{title}</h2>{description && <p className="mt-0.5 text-sm text-soft">{description}</p>}</div>
      {action}
    </div>
  );
}
export function PageHeader({ title, description, children }: { title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-6 sm:mb-12">
      <div className="max-w-4xl"><h1 className="display text-[clamp(34px,5vw,64px)]">{title}</h1>{description && <p className="mt-4 max-w-2xl text-soft">{description}</p>}</div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}
export function Metric({ label, value, note, className, large }: { label: string; value: ReactNode; note?: ReactNode; className?: string; large?: boolean }) {
  return (
    <div className={cn("min-w-0", className)}>
      <dt className="text-sm text-soft">{label}</dt>
      <dd className={cn("figure mt-2", large ? "text-6xl sm:text-7xl" : "text-[28px]")}>{typeof value === "string" ? <Figure text={value} /> : value}</dd>
      {note && <dd className="mt-2 text-sm text-soft">{note}</dd>}
    </div>
  );
}
export function Progress({ value, label, className, tone = "brand" }: { value: number; label: string; className?: string; tone?: "brand" | "soft" }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} className={cn("h-2 overflow-hidden bg-elevated", className)}>
      <div className={cn("h-full", tone === "brand" ? "bg-brand" : "bg-soft")} style={{ width: `${v}%` }} />
    </div>
  );
}
export function EmptyState({ icon: Icon, title, children, action, className }: { icon: LucideIcon; title: string; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-start gap-4 bg-surface p-6 sm:p-10", className)}>
      <Icon className="size-6 text-soft" aria-hidden />
      <div><h3 className="title text-2xl">{title}</h3><p className="mt-2 max-w-prose text-[15px] text-soft">{children}</p></div>
      {action}
    </div>
  );
}
const NOTICE = {
  info: ["bg-surface", Info, "text-soft"], success: ["bg-success/10", CircleCheck, "text-success"],
  warning: ["bg-warning/10", TriangleAlert, "text-warning"], error: ["bg-error/12", CircleAlert, "text-error"],
} as const;
export function Notice({ tone = "info", title, children, action, className, ...props }: { tone?: keyof typeof NOTICE; title?: string; children?: ReactNode; action?: ReactNode; className?: string; role?: string }) {
  const [box, Icon, color] = NOTICE[tone];
  return (
    <div className={cn("flex gap-3 p-4 sm:p-5", box, className)} {...props}>
      <Icon className={cn("mt-0.5 size-5 shrink-0", color)} aria-hidden />
      <div className="min-w-0 flex-1 text-[15px]">{title && <p className="font-semibold">{title}</p>}{children && <div className={cn("text-soft", title && "mt-0.5")}>{children}</div>}{action && <div className="mt-3 flex flex-wrap gap-2">{action}</div>}</div>
    </div>
  );
}
const TAG = { neutral: "bg-elevated text-soft", brand: "bg-brand/12 text-brand", success: "bg-success/12 text-success", warning: "bg-warning/12 text-warning", error: "bg-error/12 text-error" };
export const Tag = ({ tone = "neutral", className, ...props }: ComponentProps<"span"> & { tone?: keyof typeof TAG }) => <span className={cn("inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap", TAG[tone], className)} {...props} />;
export const Skeleton = ({ className }: { className?: string }) => <div className={cn("animate-pulse bg-card", className)} aria-hidden />;
/** The mark is a runner leaning into an M. The dot is the head, and it takes the text colour. */
export const Wordmark = ({ className }: { className?: string }) => (
  <span className={cn("inline-flex items-center display gap-2.5 text-xl", className)}>
    <svg viewBox="0 4 100 92" className="h-[1.2em] w-auto shrink-0" aria-hidden><path className="fill-brand" d="M0 96 17 20h20l11 38 28-24h15L77.5 96H58l7-32-19 17H35l-7-23-8.5 38z" /><circle cx="88.5" cy="15.5" r="11.5" fill="currentColor" /></svg>
    Marathon IQ
  </span>
);
const UNIT = /^(\/?(km|mi)|h|min|bpm|kg|lb)$/;
/** A number with its units set small, so the number is what you see: "18.5 km", "2 h 40 min", "6:25–7:25 /km". */
export function Figure({ text, className }: { text: string; className?: string }) {
  return <span className={cn("figure", className)}>{text.split(" ").map((t, n) => <Fragment key={n}>{n > 0 && " "}{UNIT.test(t) ? <span className="text-[0.4em] tracking-normal">{t}</span> : t}</Fragment>)}</span>;
}
