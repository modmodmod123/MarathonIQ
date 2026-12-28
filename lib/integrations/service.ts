import "server-only";
import { flag } from "@/lib/flags";
import { env } from "@/lib/env";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { logError } from "@/lib/telemetry";
import { decrypt, encrypt } from "./crypto";
import { PROVIDERS, providerById, type Provider, type ProviderId } from "./providers";
import { fetchWhoop, mapWhoop } from "./whoop";
import type { ProviderView } from "@/components/app/integrations";

export interface Imported {
  activities: { external_id: string; date: string; km: number | null; seconds: number; hr: number | null }[];
  metrics: { external_id: string; type: "resting_hr" | "hrv" | "sleep_duration"; value: number; unit: string; date: string }[];
}
/** Each provider needs a client ID and secret, plus the key that encrypts its tokens. */
export const isConfigured = (p: Provider) => Boolean(p.oauth && process.env[p.oauth.clientIdEnv] && process.env[p.oauth.clientSecretEnv] && env.tokenKey);
export const redirectUri = (id: ProviderId) => `${env.siteUrl}/api/integrations/${id}/callback`;

export async function listProviders(userId: string): Promise<ProviderView[]> {
  const [rows, whoopOn] = await Promise.all([must(admin().from("integrations").select("*").eq("user_id", userId)), flag("whoop")]);
  return PROVIDERS.map((p) => {
    const row = rows.find((r) => r.provider === p.id);
    const linked = row && row.connection_status !== "disconnected";
    const state = p.mode === "unavailable" ? "unavailable" : linked ? (row.connection_status as "connected") : isConfigured(p) && (p.id !== "whoop" || whoopOn) ? "available" : "not_configured";
    return { id: p.id, name: p.name, brings: p.brings, state, lastSync: row?.last_sync_at ?? null, reason: p.reason ?? (state === "not_configured" ? "This connection has not been switched on yet. Enter values by hand or import a TCX or GPX file." : null) };
  });
}

async function tokenRequest(p: Provider, body: Record<string, string>) {
  const o = p.oauth!;
  const res = await fetch(process.env[`${p.id.toUpperCase()}_TOKEN_URL`] ?? o.token, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(15_000),
    body: new URLSearchParams({ ...body, client_id: process.env[o.clientIdEnv]!, client_secret: process.env[o.clientSecretEnv]! }),
  });
  if (!res.ok) throw Object.assign(new Error("token"), { code: `oauth_${res.status}` });
  return (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number; scope?: string };
}
type Token = Awaited<ReturnType<typeof tokenRequest>>;
const storeToken = (id: string, t: Token) => must(admin().from("integration_credentials").upsert({
  integration_id: id, access_token_enc: encrypt(t.access_token, id), refresh_token_enc: t.refresh_token ? encrypt(t.refresh_token, id) : null,
  expires_at: t.expires_in ? new Date(Date.now() + t.expires_in * 1000).toISOString() : null, scopes: t.scope ?? null,
}));

/** Status becomes "connected" only after a token was issued and a first read of the runner's data succeeded. */
export async function completeConnection(userId: string, id: ProviderId, code: string) {
  const p = providerById(id)!;
  const token = await tokenRequest(p, { grant_type: "authorization_code", code, redirect_uri: redirectUri(id) });
  const row = await must(admin().from("integrations").upsert({ user_id: userId, provider: id, connection_status: "disconnected", last_error: null }, { onConflict: "user_id,provider" }).select("id").single());
  await storeToken(row.id, token);
  await sync(userId, id);
}
async function accessToken(integrationId: string, p: Provider) {
  const c = await must(admin().from("integration_credentials").select("*").eq("integration_id", integrationId).maybeSingle());
  if (!c) throw Object.assign(new Error("no token"), { code: "oauth_401" });
  if (!c.expires_at || Date.parse(c.expires_at) > Date.now() + 60_000) return decrypt(c.access_token_enc, integrationId);
  if (!c.refresh_token_enc) throw Object.assign(new Error("expired"), { code: "oauth_401" });
  const t = await tokenRequest(p, { grant_type: "refresh_token", refresh_token: decrypt(c.refresh_token_enc, integrationId), scope: "offline" });
  await storeToken(integrationId, { ...t, refresh_token: t.refresh_token ?? decrypt(c.refresh_token_enc, integrationId) });
  return t.access_token;
}
export async function sync(userId: string, id: ProviderId) {
  const p = providerById(id)!, db = admin();
  const row = await must(db.from("integrations").select("*").eq("user_id", userId).eq("provider", id).single());
  try {
    const token = await accessToken(row.id, p);
    const since = new Date(row.last_sync_at ? Date.parse(row.last_sync_at) - 3 * 86400_000 : Date.now() - 42 * 86400_000);
    const data = mapWhoop(await fetchWhoop(token, since));
    const consent = await must(db.from("user_consents").select("granted").eq("user_id", userId).eq("consent_type", "health_data").maybeSingle());
    await storeImported(userId, id, consent?.granted ? data : { activities: data.activities.map((a) => ({ ...a, hr: null })), metrics: [] });
    await must(db.from("integrations").update({ connection_status: "connected", last_sync_at: new Date().toISOString(), last_error: null }).eq("id", row.id));
    return data.activities.length;
  } catch (e) {
    const code = (e as { code?: string }).code ?? "unknown";
    const expired = ["oauth_400", "oauth_401", "oauth_403", "api_401"].includes(code);
    await db.from("integrations").update({ connection_status: expired ? "expired" : row.connection_status === "disconnected" ? "disconnected" : "error", last_error: code }).eq("id", row.id);
    await logError(`sync:${id}`, { code });
    throw e;
  }
}
/** Provider IDs are unique per runner and source, so syncing twice never duplicates anything. */
export async function storeImported(userId: string, source: ProviderId | "file_import", d: Imported) {
  const db = admin();
  if (d.activities.length) await must(db.from("running_history").upsert(d.activities.map((a) => ({ user_id: userId, source, external_id: a.external_id, activity_date: a.date, distance: a.km, duration_seconds: a.seconds, average_heart_rate: a.hr })), { onConflict: "user_id,source,external_id", ignoreDuplicates: true }));
  if (d.metrics.length) await must(db.from("runner_metrics").upsert(d.metrics.map((m) => ({ user_id: userId, source, external_id: m.external_id, metric_type: m.type, numeric_value: m.value, unit: m.unit, measurement_type: "measured" as const, recorded_at: m.date })), { onConflict: "user_id,source,metric_type,external_id", ignoreDuplicates: true }));
}
export async function disconnect(userId: string, id: ProviderId) {
  const db = admin();
  const row = await must(db.from("integrations").select("id").eq("user_id", userId).eq("provider", id).maybeSingle());
  if (!row) return;
  await must(db.from("integration_credentials").delete().eq("integration_id", row.id));
  await must(db.from("integrations").update({ connection_status: "disconnected", last_error: null }).eq("id", row.id));
}
