import type { Metadata } from "next";
import { FlagToggle } from "@/components/admin/forms";
import { Card, PageHeader, Tag } from "@/components/ui/surface";
import { requireAdmin } from "@/lib/auth";
import { env } from "@/lib/env";
import { formatDate, plural, relativeTime } from "@/lib/format";
import { PROVIDERS } from "@/lib/integrations/providers";
import { garminWebhookToken, isConfigured } from "@/lib/integrations/service";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "System" };
export default async function Page() {
  await requireAdmin();
  const db = admin(), [flags, errors, audit, stats, products] = await Promise.all([must(db.from("feature_flags").select("*").order("key")), must(db.from("app_errors").select("*").order("created_at", { ascending: false }).limit(50)), must(db.from("admin_audit_log").select("*").order("created_at", { ascending: false }).limit(30)), must(db.rpc("admin_stats")), must(db.from("plan_products").select("stripe_price_month").neq("tier", "free"))]);
  const links = (stats as unknown as { integrations: { provider: string; status: string; count: number; last_sync: string | null }[] }).integrations;
  const services = [["Payments (Stripe)", Boolean(env.stripeKey && env.stripeWebhookSecret && products.every((p) => p.stripe_price_month)), "Needs both Stripe keys and a price ID for each paid plan"], ["AI coach", env.coachEnabled, "Needs ANTHROPIC_API_KEY"], ["Daily job", Boolean(env.cronSecret), "Needs CRON_SECRET and a schedule"], ...PROVIDERS.map((p) => [p.name, isConfigured(p), p.mode === "unavailable" ? "Not offered at the moment" : "Needs its client ID, secret and the encryption key"] as const)] as const;
  return (
    <div className="space-y-6"><PageHeader title="System" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><h2 className="mb-3 title text-xl">Services</h2><ul className="divide-y">{services.map(([name, on, note]) => { const mine = links.filter((l) => PROVIDERS.find((p) => p.name === name)?.id === l.provider); return <li key={name} className="flex items-start justify-between gap-4 py-3"><div><p className="font-medium">{name}</p>{!on && <p className="text-sm text-soft">{note}</p>}{name === "Garmin" && on && <p className="mt-1 text-sm break-all text-soft">Data address for the Garmin developer portal. Treat it like a password: <code>{`${env.siteUrl}/api/webhooks/garmin/${garminWebhookToken()}`}</code></p>}{mine.map((l) => <p key={l.status} className="text-sm text-soft">{plural(l.count, "account")} {l.status}{l.last_sync && `, last sync ${relativeTime(l.last_sync)}`}</p>)}</div><Tag tone={on ? "success" : "neutral"}>{on ? "Configured" : "Not configured"}</Tag></li>; })}</ul></Card>
        <Card><h2 className="mb-3 title text-xl">Feature switches</h2><ul className="divide-y">{flags.map((f) => <li key={f.key} className="flex items-center justify-between gap-4 py-3"><div><p className="font-medium">{f.key}</p><p className="text-sm text-soft">{f.description}</p></div><FlagToggle name={f.key} enabled={f.enabled} /></li>)}</ul></Card>
        <Card><h2 className="title text-xl">Recent errors</h2><p className="mb-3 text-sm text-soft">Codes only. Personal data is never logged.</p>{errors.length ? <ul tabIndex={0} aria-label="Recent errors" className="max-h-96 divide-y overflow-y-auto text-[15px]">{errors.map((e) => <li key={e.id} className="flex justify-between gap-4 py-2"><span className="min-w-0 break-words"><b className="font-medium">{e.scope}</b> <span className="text-soft">{e.message}</span></span><time className="shrink-0 text-sm text-soft">{relativeTime(e.created_at)}</time></li>)}</ul> : <p className="text-soft">None recorded.</p>}</Card>
        <Card><h2 className="mb-3 title text-xl">Admin activity</h2>{audit.length ? <ul tabIndex={0} aria-label="Admin activity" className="max-h-96 divide-y overflow-y-auto text-[15px]">{audit.map((a) => <li key={a.id} className="flex justify-between gap-4 py-2"><span className="min-w-0 break-words">{a.action.replaceAll("_", " ")} <span className="text-soft">{a.target}</span></span><time className="shrink-0 text-sm text-soft">{formatDate(a.created_at, "day")}</time></li>)}</ul> : <p className="text-soft">Nothing yet.</p>}</Card>
      </div></div>
  );
}
