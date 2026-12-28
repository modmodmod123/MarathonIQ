import "server-only";
import { emailReady, sendEmail } from "@/lib/email";
import { env } from "@/lib/env";
import { flag } from "@/lib/flags";
import { PAID, stripe } from "@/lib/integrations/stripe-client";
import { CANCEL_DAYS, canCancelContract, LEGAL, lastCancelDay, legalComplete, START_REQUEST } from "@/lib/legal";
import { TERMS } from "@/lib/legal-text";
import { formatPrice, TIER_NAME, type Tier } from "@/lib/products";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { logError, track } from "@/lib/telemetry";
import type { Database } from "@/types/database";

// Paid contracts with consumers: when we may sell, the confirmation we owe, and the right to cancel within 14 days
// (Consumer Rights Act 2022, sections 106 to 119, and section 115A for the online cancellation function).
type Cancellation = Database["public"]["Tables"]["contract_cancellations"]["Row"];
type Subscription = Database["public"]["Tables"]["subscriptions"]["Row"];

/** Selling needs a named trader and a way to send the confirmations the law requires, so without them paid plans stay closed. */
export const canSell = async () => Boolean(env.stripeKey && legalComplete() && emailReady() && (await flag("checkout")));

const when = (iso: string) => `${new Intl.DateTimeFormat("en-IE", { dateStyle: "full", timeStyle: "long", timeZone: "Europe/Dublin" }).format(new Date(iso))}`;
const day = (d: Date) => new Intl.DateTimeFormat("en-IE", { dateStyle: "full", timeZone: "Europe/Dublin" }).format(d);
const trader = () => [LEGAL.entity, LEGAL.address, LEGAL.registration, LEGAL.vat && `VAT number ${LEGAL.vat}`, LEGAL.email, LEGAL.phone].filter(Boolean).join("\n");
export const contractName = (s: Pick<Subscription, "plan_type" | "billing_period">) => `Marathon IQ ${TIER_NAME[s.plan_type as Tier]}, paid ${s.billing_period === "year" ? "yearly" : "monthly"}`;
export const cancellable = (s: Pick<Subscription, "status" | "stripe_subscription_id" | "contract_started_at">) => Boolean(s.stripe_subscription_id) && PAID.includes(s.status) && canCancelContract(s.contract_started_at);

/** Emails the contract to a new subscriber. Safe to call again: it does nothing once sent, and the daily job retries failures. */
export async function confirmContract(userId: string) {
  const s = await must(admin().from("subscriptions").select("*").eq("user_id", userId).single());
  if (!s.contract_started_at || s.contract_confirmed_at || !PAID.includes(s.status)) return;
  try {
    const [{ data }, product] = await Promise.all([admin().auth.admin.getUserById(userId), must(admin().from("plan_products").select("*").eq("tier", s.plan_type).single())]);
    if (!data.user?.email) return;
    const yearly = s.billing_period === "year", price = formatPrice((yearly ? product.price_year_cents : product.price_month_cents) ?? 0);
    await sendEmail({
      to: data.user.email, subject: `Your contract: ${contractName(s)}`, attachments: [{ filename: "marathon-iq-terms.txt", content: `Marathon IQ terms and conditions, ${LEGAL.updated}\n${plain(TERMS)}` }],
      text: `Thank you for your order. This email confirms your contract. Please keep it.

WHAT YOU ORDERED
${contractName(s)}
Ordered on ${when(s.contract_started_at)}
${product.features.map((f) => `- ${f}`).join("\n")}

PRICE
${price} a ${yearly ? "year" : "month"}, including any VAT, less any discount shown when you paid. It renews at this price every ${yearly ? "year" : "month"} until you stop it. You can stop it at any time: ${env.siteUrl}/app/subscription

STARTING STRAIGHT AWAY
When you ordered, you told us: "${START_REQUEST}"

YOUR RIGHT TO CANCEL
You can cancel this contract within ${CANCEL_DAYS} days without giving any reason, until the end of ${day(lastCancelDay(s.contract_started_at))}. We will refund everything you paid within 14 days, to the way you paid.
You can do it online at ${env.siteUrl}/app/subscription/cancel. If you use this online feature, we will send you an acknowledgement of receipt without delay, on a durable medium such as email, with its content and the date and time you sent it. You can also write to us. The attached terms include a form you can use, but you do not have to use it.

IF SOMETHING IS WRONG
The law says the service must match its description, be fit for purpose and be of the quality you can reasonably expect. Tell us if it is not: ${env.siteUrl}/contact

WHO YOU BOUGHT FROM
${trader()}
`,
    });
    await must(admin().from("subscriptions").update({ contract_confirmed_at: new Date().toISOString() }).eq("id", s.id));
  } catch (e) { await logError("contract_confirmation", e); }
}

/** Records the runner's cancellation first, because it counts from the moment it is sent, whatever happens to the steps after it. */
export async function cancelContract(user: { id: string; email: string }, name: string): Promise<Cancellation | null> {
  const s = await must(admin().from("subscriptions").select("*").eq("user_id", user.id).single());
  if (!s.stripe_subscription_id) return null;
  const db = admin().from("contract_cancellations"), existing = await must(db.select("*").eq("stripe_subscription_id", s.stripe_subscription_id).maybeSingle());
  if (existing) return finishCancellation(existing);
  if (!cancellable(s)) return null;
  const row = await must(db.insert({ user_id: user.id, name, email: user.email, contract: contractName(s), stripe_customer_id: s.stripe_customer_id, stripe_subscription_id: s.stripe_subscription_id, contract_started_at: s.contract_started_at! }).select("*").single());
  await track(user.id, "contract_cancelled");
  return finishCancellation(row);
}
/** Stops billing and sends the acknowledgement. Each step is recorded, so the daily job can repeat only what failed. */
export async function finishCancellation(c: Cancellation): Promise<Cancellation> {
  const save = async (v: Partial<Cancellation>) => { await must(admin().from("contract_cancellations").update(v).eq("id", c.id)); c = { ...c, ...v }; };
  if (!c.billing_stopped_at) try {
    const s = stripe();
    if (!s) throw Object.assign(new Error("Stripe is not configured"), { code: "stripe_missing" });
    const now = await s.subscriptions.retrieve(c.stripe_subscription_id);
    if (now.status !== "canceled") await s.subscriptions.cancel(c.stripe_subscription_id);
    await save({ billing_stopped_at: new Date().toISOString() });
  } catch (e) { await logError("cancellation_billing", e); }
  if (!c.acknowledged_at) try {
    await sendEmail({
      to: c.email, subject: "We have received your cancellation",
      text: `We have received your cancellation. Please keep this email.

WHAT YOU SENT US
"${statement(c)}"
Name: ${c.name}
Contract: ${c.contract}
Ordered on: ${when(c.contract_started_at)}
Sent on: ${when(c.submitted_at)}
Reference: ${c.id}

WHAT HAPPENS NEXT
Your paid plan ends and you will not be charged again. We will refund everything you paid under this contract by ${day(refundDue(c))}, to the way you paid. Your account and training history stay, on the Free plan.

${trader()}
`,
    });
    await save({ acknowledged_at: new Date().toISOString() });
    // The refund is made by hand in Stripe, so the owner has to know about it.
    if (LEGAL.email) await sendEmail({ to: LEGAL.email, subject: "Refund due: a contract was cancelled", text: `A customer cancelled within ${CANCEL_DAYS} days. Refund everything they paid in Stripe by ${day(refundDue(c))}.\n\nContract: ${c.contract}\nStripe customer: ${c.stripe_customer_id}\nReference: ${c.id}\n\nSee ${env.siteUrl}/admin/support` });
  } catch (e) { await logError("cancellation_email", e); }
  return c;
}
export const statement = (c: Pick<Cancellation, "contract">) => `I cancel my contract for ${c.contract}.`;
export const refundDue = (c: Pick<Cancellation, "submitted_at">) => new Date(new Date(c.submitted_at).getTime() + 14 * 864e5);

/** Daily: repeats any confirmation, acknowledgement or billing stop that failed. */
export async function retryContracts() {
  const [unconfirmed, unfinished] = await Promise.all([
    must(admin().from("subscriptions").select("user_id").not("contract_started_at", "is", null).is("contract_confirmed_at", null).in("status", PAID).limit(500)),
    must(admin().from("contract_cancellations").select("*").or("acknowledged_at.is.null,billing_stopped_at.is.null").limit(500)),
  ]);
  for (const s of unconfirmed) await confirmContract(s.user_id);
  for (const c of unfinished) await finishCancellation(c);
}
/** The terms as plain text for an attachment. */
const plain = (md: string) => md.replace(/^#+ (.*)$/gm, (_, t: string) => t.toUpperCase()).replace(/\*\*/g, "").replace(/\[([^\]]+)\]\((\/[^)]*)\)/g, (_, t: string, p: string) => `${t} (${env.siteUrl}${p})`).replace(/\[([^\]]+)\]\((https[^)]*)\)/g, "$1 ($2)");
/** The runner's most recent cancellation, if there is one. */
export const latestCancellation = (userId: string) => must(admin().from("contract_cancellations").select("*").eq("user_id", userId).order("submitted_at", { ascending: false }).limit(1).maybeSingle());
