import "server-only";

/** Server configuration. Optional services report "not configured" instead of pretending to work. */
function required(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`Missing environment variable ${name}. See docs/SETUP.md.`);
  return v;
}
export const env = {
  get supabaseUrl() { return required("NEXT_PUBLIC_SUPABASE_URL"); },
  get supabaseKey() { return required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"); },
  get supabaseSecret() { return required("SUPABASE_SECRET_KEY"); },
  get siteUrl() { return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""); },
  get stripeKey() { return process.env.STRIPE_SECRET_KEY || null; },
  get stripeWebhookSecret() { return process.env.STRIPE_WEBHOOK_SECRET || null; },
  get coachEnabled() { return Boolean(process.env.ANTHROPIC_API_KEY); },
  get coachModel() { return process.env.COACH_MODEL || "claude-opus-5-6"; },
  get tokenKey() { return process.env.INTEGRATION_ENCRYPTION_KEY || null; },
  get cronSecret() { return process.env.CRON_SECRET || null; },
};
