"use client";
import Link from "next/link";
import { useState } from "react";
import { startCheckout } from "@/actions/billing";
import type { Product } from "@/components/billing/plans";
import { Button } from "@/components/ui/button";
import { Checkbox, FormMessage } from "@/components/ui/form";
import { Dialog } from "@/components/ui/overlay";
import { useAction } from "@/hooks/use-action";
import { CANCEL_DAYS, START_REQUEST } from "@/lib/legal";
import { formatPrice } from "@/lib/products";

export interface Order { product: Product; period: "month" | "year"; cents: number }
/** The order summary that consumer law requires before payment: what it is, the full price, how long it runs and how to get out of it. */
export function OrderDialog({ order, onClose }: { order: Order | null; onClose: () => void }) {
  return <Dialog open={Boolean(order)} onOpenChange={(o) => !o && onClose()} title={`Your order: ${order?.product.name ?? ""}`} description="Check the details, then continue to pay on Stripe.">{order && <Summary {...order} />}</Dialog>;
}
function Summary({ product, period, cents }: Order) {
  const [start, setStart] = useState(false), [missing, setMissing] = useState(false), checkout = useAction(startCheckout, { quiet: true }), price = formatPrice(cents);
  return (
    <form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); setMissing(!start); if (start) checkout.run(product.tier, period, true); }}>
      <ul className="list-disc space-y-1 pl-5 text-[15px]">{product.features.map((f) => <li key={f}>{f}</li>)}</ul>
      <dl className="divide-y border-y text-[15px]">{[
        ["Price", `${price} a ${period}, including any VAT`],
        ["Payment", `${price} today, then ${price} every ${period} until you stop it`],
        ["Stopping the renewal", "Any time, under Subscription. You keep access until the end of the period you paid for."],
        ["Changing your mind", `Cancel within ${CANCEL_DAYS} days for a full refund.`],
      ].map(([t, d]) => <div key={t} className="grid gap-1 py-3 sm:grid-cols-[150px_1fr] sm:gap-4"><dt className="font-semibold">{t}</dt><dd className="text-soft">{d}</dd></div>)}</dl>
      <Checkbox checked={start} onChange={(e) => { setStart(e.target.checked); setMissing(false); }} label={START_REQUEST} error={missing ? "Tick this box so that we can start your plan now." : undefined} />
      {checkout.result && !checkout.result.ok && <FormMessage result={checkout.result} />}
      <Button type="submit" className="w-full" loading={checkout.pending}>Continue to payment</Button>
      <p className="text-sm text-soft">The <Link className="underline underline-offset-4" href="/terms" target="_blank">terms and conditions<span className="sr-only"> (opens in a new tab)</span></Link> apply. We email you a copy with your order.</p>
    </form>
  );
}
