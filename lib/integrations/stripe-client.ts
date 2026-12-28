import "server-only";
import Stripe from "stripe";
import { env } from "@/lib/env";

let client: Stripe | null = null;
export function stripe() {
  if (!env.stripeKey) return null;
  const mock = process.env.STRIPE_API_HOST; // Points at a local stand-in during tests.
  return (client ??= new Stripe(env.stripeKey, { maxNetworkRetries: 2, timeout: 20_000, ...(mock ? { host: mock.split(":")[0], port: Number(mock.split(":")[1]), protocol: "http" as const } : {}) }));
}
export const PAID = ["active", "trialing", "past_due"];
