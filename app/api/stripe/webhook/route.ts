import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { env } from "@/lib/env";
import { handleStripeEvent } from "@/lib/integrations/stripe";
import { stripe } from "@/lib/integrations/stripe-client";
import { logError } from "@/lib/telemetry";

/** The source of truth for paid access. Unsigned or badly signed requests never reach the database. */
export async function POST(request: NextRequest) {
  const s = stripe(), secret = env.stripeWebhookSecret, signature = request.headers.get("stripe-signature");
  if (!s || !secret) return NextResponse.json({ error: "Not configured" }, { status: 503 });
  let event: Stripe.Event;
  try { event = await s.webhooks.constructEventAsync(await request.text(), signature ?? "", secret); } catch { return NextResponse.json({ error: "Invalid signature" }, { status: 400 }); }
  try { return NextResponse.json({ result: await handleStripeEvent(event) }); } catch (e) {
    await logError(`stripe_webhook:${event.type}`, e);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 }); // Stripe will retry.
  }
}
