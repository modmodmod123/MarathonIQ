"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { startCheckout } from "@/actions/billing";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/cn";
import { formatPrice, type Tier } from "@/lib/products";

export interface Product { tier: Tier; name: string; tagline: string; price_month_cents: number | null; price_year_cents: number | null; features: string[] }
/** Used on the public pricing page and inside the app, so prices can never disagree. */
export function Plans({ products, current, open }: { products: Product[]; current?: Tier; open: boolean }) {
  const [year, setYear] = useState(false), checkout = useAction(startCheckout), [busy, setBusy] = useState<Tier | null>(null);
  const saving = Math.max(0, ...products.map((p) => (p.price_year_cents && p.price_month_cents ? Math.round((1 - p.price_year_cents / (p.price_month_cents * 12)) * 100) : 0)));
  return (
    <div>
      {saving > 0 && <div role="group" aria-label="Billing period" className="mb-6 inline-flex rounded-md border p-0.5">{[false, true].map((y) => <button key={String(y)} type="button" aria-pressed={year === y} onClick={() => setYear(y)} className={cn("h-10 rounded-sm px-4 text-[15px] font-medium", year === y ? "bg-elevated text-ink" : "text-soft hover:text-ink")}>{y ? `Yearly, save ${saving}%` : "Monthly"}</button>)}</div>}
      <ul className="grid gap-4 lg:grid-cols-3">
        {products.map((p) => {
          const yearly = year && p.price_year_cents != null, cents = yearly ? p.price_year_cents! : p.price_month_cents ?? 0, mine = current === p.tier;
          return (
            <li key={p.tier} className={cn("flex flex-col rounded-lg border bg-card p-6", p.tier === "premium" && "border-lime/60")}>
              <h3 className="text-xl font-semibold">{p.name}</h3><p className="mt-1 text-[15px] text-soft">{p.tagline}</p>
              <p className="mt-5"><span className="num text-4xl font-bold tracking-tight">{formatPrice(cents)}</span>{cents > 0 && <span className="text-soft"> a {yearly ? "year" : "month"}</span>}</p>
              <p className="mt-1 min-h-5 text-sm text-soft">{yearly ? `${formatPrice(Math.round(cents / 12))} a month, billed once a year` : year && cents > 0 ? "Billed monthly" : ""}</p>
              <ul className="mt-5 mb-8 space-y-2.5 text-[15px]">{p.features.map((f) => <li key={f} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-lime" aria-hidden />{f}</li>)}</ul>
              <div className="mt-auto">
                {!current ? <Button className="w-full" variant={p.tier === "premium" ? "primary" : "secondary"} asChild><Link href="/signup">{p.tier === "free" ? "Start free" : `Start free, then choose ${p.name}`}</Link></Button>
                  : mine ? <p className="flex h-11 items-center justify-center rounded-md border text-[15px] text-soft">Your current plan</p>
                  : p.tier === "free" || current !== "free" ? null
                  : <Button className="w-full" variant={p.tier === "premium" ? "primary" : "secondary"} disabled={!open} loading={checkout.pending && busy === p.tier} onClick={() => { setBusy(p.tier); checkout.run(p.tier, yearly ? "year" : "month"); }}>{open ? `Choose ${p.name}` : "Not open yet"}</Button>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
