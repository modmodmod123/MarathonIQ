"use client";
import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { OrderDialog, type Order } from "@/components/billing/order";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatPrice, type Tier } from "@/lib/products";

export interface Product { tier: Tier; name: string; tagline: string; price_month_cents: number | null; price_year_cents: number | null; features: string[] }
/** Used on the public pricing page and inside the app, so prices can never disagree. */
export function Plans({ products, current, open, brief }: { products: Product[]; current?: Tier; open: boolean; brief?: boolean }) {
  const [year, setYear] = useState(false), [order, setOrder] = useState<Order | null>(null);
  const saving = Math.max(0, ...products.map((p) => (p.price_year_cents && p.price_month_cents ? Math.round((1 - p.price_year_cents / (p.price_month_cents * 12)) * 100) : 0)));
  return (
    <div>
      {saving > 0 && <div role="group" aria-label="Billing period" className="mb-10 inline-flex rounded-md border border-muted p-0.5">{[false, true].map((y) => <button key={String(y)} type="button" aria-pressed={year === y} onClick={() => setYear(y)} className={cn("h-10 rounded-sm px-4 text-[15px] font-semibold", year === y ? "bg-ink text-bg" : "text-soft hover:text-ink")}>{y ? `Yearly, save ${saving}%` : "Monthly"}</button>)}</div>}
      <ul className="grid gap-x-10 gap-y-16 lg:grid-cols-3">
        {products.map((p) => {
          const yearly = year && p.price_year_cents != null, cents = yearly ? p.price_year_cents! : p.price_month_cents ?? 0, mine = current === p.tier;
          return (
            <li key={p.tier} className={cn("flex flex-col border-t-4 pt-6", p.tier === "premium" ? "border-brand" : "border-ink")}>
              <h3 className="title text-2xl">{p.name}</h3><p className="mt-1 text-[15px] text-soft">{p.tagline}</p>
              <p className="mt-8"><span className="figure text-[88px] sm:text-[104px]">{formatPrice(cents)}</span>{cents > 0 && <span className="ml-1 text-soft"> a {yearly ? "year" : "month"}</span>}</p>
              <p className="mt-1 min-h-5 text-sm text-soft">{yearly ? `${formatPrice(Math.round(cents / 12))} a month, billed once a year` : year && cents > 0 ? "Billed monthly" : ""}</p>
              <ul className="mt-6 mb-10 space-y-3">{(brief ? p.features.slice(0, 3) : p.features).map((f) => <li key={f} className="flex gap-2.5"><Check className="mt-1 size-4 shrink-0" aria-hidden />{f}</li>)}</ul>
              <div className="mt-auto">
                {!current ? <Button className="w-full" variant={p.tier === "premium" ? "primary" : "secondary"} asChild><Link href="/signup">{p.tier === "free" ? "Start free" : `Start free, then choose ${p.name}`}</Link></Button>
                  : mine ? <p className="flex h-11 items-center justify-center rounded-md border text-[15px] text-soft">Your current plan</p>
                  : p.tier === "free" || current !== "free" ? null
                  : <Button className="w-full" variant={p.tier === "premium" ? "primary" : "secondary"} disabled={!open} onClick={() => setOrder({ product: p, period: yearly ? "year" : "month", cents })}>{open ? `Choose ${p.name}` : "Not open yet"}</Button>}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-8 text-sm text-soft">Prices are in euros and include any VAT. Paid plans renew until you stop them.</p>
      <OrderDialog order={order} onClose={() => setOrder(null)} />
    </div>
  );
}
