import "server-only";
import type Stripe from "stripe";
import { PAID, stripe } from "@/lib/integrations/stripe-client";
import { confirmContract } from "@/lib/services/contracts";
import { notify } from "@/lib/services/notifications";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { track } from "@/lib/telemetry";
import type { Tier } from "@/lib/products";


async function tierForPrice(price: string | undefined): Promise<{ tier: Tier; period: "month" | "year" } | null> {
  if (!price) return null;
  const rows = await must(admin().from("plan_products").select("tier, stripe_price_month, stripe_price_year"));
  for (const r of rows) {
    if (r.stripe_price_month === price) return { tier: r.tier, period: "month" };
    if (r.stripe_price_year === price) return { tier: r.tier, period: "year" };
  }
  return null;
}
/** The only code that changes someone's paid access. Called with verified webhook events, never from a browser redirect. */
export async function handleStripeEvent(event: Stripe.Event) {
  const db = admin();
  const seen = await must(db.from("stripe_events").select("id").eq("id", event.id).maybeSingle());
  if (seen) return "duplicate";
  const outcome = await apply(event);
  // Recorded last: if processing throws, Stripe retries and the event is handled again.
  await must(db.from("stripe_events").upsert({ id: event.id, type: event.type }, { ignoreDuplicates: true }));
  return outcome;
}
const idOf = (x: string | { id: string } | null | undefined) => (typeof x === "string" ? x : x?.id ?? null);

async function apply(event: Stripe.Event): Promise<string> {
  const db = admin();
  switch (event.type) {
    case "customer.subscription.created": case "customer.subscription.updated": case "customer.subscription.deleted": {
      // Webhooks can arrive late or out of order, so the event is only a signal. The current state always comes from Stripe.
      const s = await stripe()!.subscriptions.retrieve(event.data.object.id), customer = idOf(s.customer)!;
      const row = await must(db.from("subscriptions").select("*").eq("stripe_customer_id", customer).maybeSingle());
      if (!row) return "unknown_customer";
      const at = new Date(event.created * 1000).toISOString();
      // A late event about an old subscription must not cancel a newer one.
      const current = row.stripe_subscription_id, live = PAID.includes(row.status);
      if (current && current !== s.id && live && !PAID.includes(s.status)) return "other_subscription";
      const item = s.items.data[0], match = await tierForPrice(item?.price.id);
      if (!match && PAID.includes(s.status)) throw Object.assign(new Error("Unknown price"), { code: "stripe_unknown_price" });
      const ended = !PAID.includes(s.status);
      const end = item?.current_period_end ?? null;
      // A new subscription, or a switch to another plan or billing period, is a new contract with its own 14 days to cancel.
      const newContract = !ended && (!live || !row.contract_started_at || row.plan_type !== match!.tier || row.billing_period !== match!.period);
      await must(db.from("subscriptions").update({
        stripe_subscription_id: s.id, status: s.status, plan_type: ended ? "free" : match!.tier, billing_period: match?.period ?? row.billing_period,
        current_period_end: end ? new Date(end * 1000).toISOString() : row.current_period_end, cancel_at_period_end: s.cancel_at_period_end || Boolean(s.cancel_at), past_due_since: s.status === "past_due" ? row.past_due_since ?? at : null, last_event_at: at,
        ...(newContract ? { contract_started_at: at, contract_confirmed_at: null } : {}),
      }).eq("id", row.id));
      if (newContract) await confirmContract(row.user_id);
      if (!live && !ended) { await track(row.user_id, "subscription_started", { tier: match!.tier, period: match!.period }); await notify(row.user_id, [{ type: "billing", key: `sub:${s.id}`, title: `Welcome to ${match!.tier === "elite" ? "Elite" : "Premium"}`, message: "Your subscription is active and everything is unlocked.", href: "/app/subscription" }]); }
      if (live && ended) { await track(row.user_id, "subscription_cancelled"); await notify(row.user_id, [{ type: "billing", key: `end:${s.id}`, title: "Your subscription has ended", message: "You are on the Free plan. Everything you logged is still here.", href: "/app/subscription" }]); }
      return "updated";
    }
    case "invoice.payment_failed": {
      const customer = idOf(event.data.object.customer);
      const row = customer && (await must(db.from("subscriptions").select("user_id").eq("stripe_customer_id", customer).maybeSingle()));
      if (row) await notify(row.user_id, [{ type: "billing", key: `failed:${event.data.object.id}`, title: "Your payment did not go through", message: "Please update your card. You keep access for 7 days while we retry.", href: "/app/subscription" }]);
      return "notified";
    }
    case "charge.refunded": {
      const customer = idOf(event.data.object.customer);
      const row = customer && (await must(db.from("subscriptions").select("user_id").eq("stripe_customer_id", customer).maybeSingle()));
      // The refund owed after a cancellation has been paid once the whole charge is returned.
      if (customer && event.data.object.refunded) await must(db.from("contract_cancellations").update({ refunded_at: new Date().toISOString() }).eq("stripe_customer_id", customer).is("refunded_at", null));
      if (row) await notify(row.user_id, [{ type: "billing", key: `refund:${event.data.object.id}`, title: "Your refund is on its way", message: "It usually reaches your account within 5 to 10 working days.", href: "/app/subscription" }]);
      return "notified";
    }
    default: return "ignored";
  }
}
/** Stores the customer before checkout, so webhooks can always be matched to an account. */
export async function customerFor(user: { id: string; email: string }) {
  const s = stripe()!, row = await must(admin().from("subscriptions").select("stripe_customer_id").eq("user_id", user.id).single());
  if (row.stripe_customer_id) return row.stripe_customer_id;
  const c = await s.customers.create({ email: user.email, metadata: { user_id: user.id } }, { idempotencyKey: `customer-${user.id}` });
  await must(admin().from("subscriptions").update({ stripe_customer_id: c.id }).eq("user_id", user.id));
  return c.id;
}
export async function cancelForDeletion(userId: string) {
  const row = await must(admin().from("subscriptions").select("stripe_subscription_id, status").eq("user_id", userId).maybeSingle());
  if (!row?.stripe_subscription_id || !PAID.includes(row.status)) return;
  const s = stripe();
  if (!s) throw Object.assign(new Error("Stripe is not configured"), { code: "stripe_missing" });
  await s.subscriptions.cancel(row.stripe_subscription_id);
}
