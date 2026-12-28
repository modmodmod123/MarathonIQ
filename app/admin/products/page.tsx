import type { Metadata } from "next";
import { ProductForm } from "@/components/admin/forms";
import { Notice, PageHeader } from "@/components/ui/surface";
import { requireAdmin } from "@/lib/auth";
import { env } from "@/lib/env";
import { TIERS } from "@/lib/products";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Products" };
const euro = (c: number | null) => (c == null ? "" : (c / 100).toFixed(2));
export default async function Page() {
  await requireAdmin();
  const rows = await must(admin().from("plan_products").select("*"));
  return <div className="space-y-6"><PageHeader title="Products and limits" description="Changes apply to every runner on that plan straight away." />
    {!env.stripeKey && <Notice tone="warning" title="Stripe is not configured">Nobody can subscribe until the Stripe keys are set on the server and price IDs are added here. See docs/SETUP.md.</Notice>}
    {TIERS.map((t) => { const p = rows.find((r) => r.tier === t)!; return <ProductForm key={`${t}-${p.updated_at}`} initial={{ tier: t, name: p.name, tagline: p.tagline, price_month_cents: euro(p.price_month_cents), price_year_cents: euro(p.price_year_cents), stripe_price_month: p.stripe_price_month ?? "", stripe_price_year: p.stripe_price_year ?? "", visible_plan_weeks: p.visible_plan_weeks?.toString() ?? "", coach_messages_per_month: String(p.coach_messages_per_month), adaptive_training: p.adaptive_training, race_day_centre: p.race_day_centre, full_academy: p.full_academy, analytics_level: p.analytics_level, features: p.features.join("\n") }} />; })}</div>;
}
