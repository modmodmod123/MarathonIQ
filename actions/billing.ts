"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, GENERIC, type ActionResult } from "@/lib/action";
import { requireOnboarded } from "@/lib/auth";
import { env } from "@/lib/env";
import { flag } from "@/lib/flags";
import { customerFor, PAID, stripe } from "@/lib/integrations/stripe";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { allowed, logError } from "@/lib/telemetry";

const CLOSED = "Payments are not open yet. Please check back soon.";
export async function startCheckout(tier: string, period: string): Promise<ActionResult> {
  const { user } = await requireOnboarded(), p = z.object({ tier: z.enum(["premium", "elite"]), period: z.enum(["month", "year"]) }).safeParse({ tier, period });
  if (!p.success) return fail(GENERIC);
  const s = stripe();
  if (!s || !(await flag("checkout"))) return fail(CLOSED);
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
      subscription_data: { metadata: { user_id: user.id } }, success_url: `${env.siteUrl}/app/subscription?checkout=done`, cancel_url: `${env.siteUrl}/app/subscription?checkout=cancelled`,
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
