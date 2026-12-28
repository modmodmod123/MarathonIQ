import "server-only";
import type { Product } from "@/components/billing/plans";
import { TIERS } from "@/lib/products";
import { admin } from "@/lib/supabase/admin";
import { must } from "./profile";

export async function loadProducts(): Promise<Product[]> {
  const rows = await must(admin().from("plan_products").select("tier, name, tagline, price_month_cents, price_year_cents, features"));
  return TIERS.map((t) => rows.find((r) => r.tier === t)!);
}
