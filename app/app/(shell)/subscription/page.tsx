import type { Metadata } from "next";
import Link from "next/link";
import { CheckoutPending, ManageBilling } from "@/components/billing/manage";
import { Plans } from "@/components/billing/plans";
import { Button } from "@/components/ui/button";
import { Card, Notice, PageHeader, Tag } from "@/components/ui/surface";
import { requireOnboarded } from "@/lib/auth";
import { coachUsage } from "@/lib/coach/service";
import { formatDate } from "@/lib/format";
import { TIER_NAME, TIERS, type Tier } from "@/lib/products";
import { CANCEL_DAYS, lastCancelDay } from "@/lib/legal";
import { cancellable, canSell, latestCancellation, refundDue } from "@/lib/services/contracts";
import { must } from "@/lib/services/profile";

export const metadata: Metadata = { title: "Subscription" };
export default async function Page({ searchParams }: PageProps<"/app/subscription">) {
  const { db, user, tier, limits, today } = await requireOnboarded(), { checkout } = await searchParams;
  const [sub, products, on, used, cancelled] = await Promise.all([must(db.from("subscriptions").select("*").eq("user_id", user.id).single()), must(db.from("plan_products").select("*")), canSell(), coachUsage(user.id, today), latestCancellation(user.id)]);
  const paid = tier !== "free", end = sub.current_period_end && formatDate(sub.current_period_end, "long"), ready = on && products.some((p) => p.stripe_price_month);
  const ended = Boolean(cancelled && cancelled.stripe_subscription_id === sub.stripe_subscription_id);
  return (
    <div className="space-y-12">
      <PageHeader title="Subscription" />
      {checkout === "done" && !paid && <CheckoutPending />}
      {checkout === "done" && paid && <Notice role="status" tone="success" title={`You are on ${TIER_NAME[tier]}`}>Your payment is confirmed and everything is unlocked. <Link className="text-ink underline underline-offset-4" href="/app/training-plan">See your full plan</Link></Notice>}
      {checkout === "cancelled" && !paid && <Notice role="status">Checkout was cancelled. You have not been charged.</Notice>}
      {sub.status === "past_due" && <Notice tone="warning" title="Your last payment did not go through" action={<ManageBilling label="Update payment details" />}>{paid ? "You keep access for 7 days after your renewal date while we retry the payment." : "Your access is on hold until the payment succeeds. Your data is safe."}</Notice>}
      <Card className="flex flex-wrap items-center justify-between gap-6"><div>
        <h2 className="flex items-center gap-3 title text-xl">{TIER_NAME[tier]}{sub.cancel_at_period_end && paid && <Tag tone="warning">Ends {end}</Tag>}</h2>
        <p className="mt-1 text-soft">{!paid ? `You can see weeks 1 to ${limits.visible_plan_weeks} of your plan. No card on file and nothing to cancel.` : sub.cancel_at_period_end ? `You keep ${TIER_NAME[tier]} until ${end}. After that you move to Free and keep all your data.` : end ? `Renews on ${end}, ${sub.billing_period === "year" ? "yearly" : "monthly"}.` : "Active."}</p>
        {limits.coach_messages_per_month > 0 && <p className="mt-1 text-soft">{used} of {limits.coach_messages_per_month} coach messages used this month.</p>}</div>
        {sub.stripe_customer_id && sub.stripe_subscription_id && <ManageBilling label={paid ? "Change plan or stop renewal" : "Billing history"} />}</Card>
      {ended && cancelled && !cancelled.refunded_at && <Notice role="status" tone="success" title="Your contract is cancelled">We received your cancellation on {formatDate(cancelled.submitted_at, "long")}. You will not be charged again, and we will refund you by {formatDate(refundDue(cancelled).toISOString(), "long")}.</Notice>}
      {!ended && cancellable(sub) && <Card><h2 className="title text-xl">Changed your mind?</h2><p className="mt-1 mb-4 max-w-prose text-soft">You can cancel this contract within {CANCEL_DAYS} days of ordering, until {formatDate(lastCancelDay(sub.contract_started_at!).toISOString(), "long")}, and get a full refund. You do not have to give a reason.</p><Button variant="secondary" asChild><Link href="/app/subscription/cancel">Cancel contract here</Link></Button></Card>}
      {!ready && !paid && <Notice title="Payments are not open yet">You can use everything in the Free plan now. Paid plans will be available here once payments are switched on.</Notice>}
      <Plans current={tier} open={ready} products={TIERS.map((t: Tier) => products.find((p) => p.tier === t)!)} />
      <p className="max-w-prose text-sm text-soft">Payments are handled by Stripe. We never see or store your card details. You can cancel at any time and keep access until the end of the period you paid for. See the <Link href="/terms" className="underline underline-offset-4">terms</Link> for refunds and your right to withdraw.</p>
    </div>
  );
}
