"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, GENERIC, invalid, ok, type ActionResult } from "@/lib/action";
import { requireOnboarded, requireRunner } from "@/lib/auth";
import { env } from "@/lib/env";
import { customerFor } from "@/lib/integrations/stripe";
import { PAID, stripe } from "@/lib/integrations/stripe-client";
import { START_REQUEST } from "@/lib/legal";
import { cancelContract, canSell } from "@/lib/services/contracts";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { allowed, logError } from "@/lib/telemetry";

const CLOSED = "Payments are not open yet. Please check back soon.";
export async function startCheckout(tier: string, period: string, startNow: boolean): Promise<ActionResult> {
  const { user } = await requireOnboarded(), p = z.object({ tier: z.enum(["premium", "elite"]), period: z.enum(["month", "year"]) }).safeParse({ tier, period });
  if (!p.success) return fail(GENERIC);
  if (user.guest) redirect("/app/save-plan?why=account"); // A contract needs an email address to confirm it to.
  const s = stripe();
  if (!s || !(await canSell())) return fail(CLOSED);
  if (startNow !== true) return fail("Please confirm that you want your plan to start now.");
  if (!(await allowed(`checkout:${user.id}`, 10, 3600))) return fail("Too many attempts. Please try again in an hour.");
  let url: string | null;
  try {
    const [product, sub] = await Promise.all([must(admin().from("plan_products").select("stripe_price_month, stripe_price_year").eq("tier", p.data.tier).single()), must(admin().from("subscriptions").select("status, stripe_subscription_id").eq("user_id", user.id).single())]);
    // Changing an existing subscription goes through the billing portal, so nobody ends up paying twice.
    if (sub.stripe_subscription_id && PAID.includes(sub.status)) return await openPortal();
    const price = p.data.period === "month" ? product.stripe_price_month : product.stripe_price_year;
    if (!price) return fail(CLOSED);
    const session = await s.checkout.sessions.create({
      mode: "subscription", customer: await customerFor(user), client_reference_id: user.id, line_items: [{ price, quantity: 1 }], allow_promotion_codes: true,
      submit_type: "pay",
      custom_text: { submit: { message: `You will pay this amount every ${p.data.period} until you cancel. You can cancel within 14 days for a full refund. [Terms](${env.siteUrl}/terms)` } },
      subscription_data: { metadata: { user_id: user.id, start_request: START_REQUEST } }, success_url: `${env.siteUrl}/app/subscription?checkout=done`, cancel_url: `${env.siteUrl}/app/subscription?checkout=cancelled`,
    });
    url = session.url;
  } catch (e) {
    if ((e as { digest?: string }).digest?.startsWith("NEXT_")) throw e;
    await logError("checkout", e);
    return fail("We could not open the payment page. You have not been charged. Please try again.");
  }
  if (!url) return fail(GENERIC);
  redirect(url);
}
export async function openPortal(): Promise<ActionResult> {
  const { user } = await requireOnboarded(), s = stripe();
  if (!s) return fail(CLOSED);
  let url: string;
  try {
    const row = await must(admin().from("subscriptions").select("stripe_customer_id").eq("user_id", user.id).single());
    if (!row.stripe_customer_id) return fail("There is no billing account to manage yet.");
    url = (await s.billingPortal.sessions.create({ customer: row.stripe_customer_id, return_url: `${env.siteUrl}/app/subscription` })).url;
  } catch (e) {
    await logError("portal", e);
    return fail("We could not open the billing page. Please try again.");
  }
  redirect(url);
}
/** Section 115A: the runner sends the statement themselves, and it counts even if a later step fails. */
export async function sendCancellation(input: unknown): Promise<ActionResult<{ sentAt: string; email: string; reference: string; emailed: boolean }>> {
  const { user } = await requireRunner(), p = z.object({ name: z.string().trim().min(1, "Enter your name.").max(100, "Keep this under 100 characters.") }).safeParse(input);
  if (!p.success) return invalid(p.error);
  try {
    const c = await cancelContract(user, p.data.name);
    if (!c) return fail("There is no paid contract here that can still be cancelled this way. You can stop the next renewal under Subscription.");
    revalidatePath("/app", "layout");
    return ok(undefined, { sentAt: c.submitted_at, email: c.email, reference: c.id, emailed: Boolean(c.acknowledged_at) });
  } catch (e) {
    await logError("cancel_contract", e);
    return fail("We could not record your cancellation just now. Please try again, or write to us through the contact page. A written message counts too.");
  }
}
