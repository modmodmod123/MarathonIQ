import "server-only";
import { createHmac } from "node:crypto";
import { flag, type Flag } from "@/lib/flags";
import { env } from "@/lib/env";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { logError } from "@/lib/telemetry";
import { decrypt, encrypt } from "./crypto";
import { PROVIDERS, providerById, type Provider, type ProviderId } from "./providers";
import { canReadRuns, garminPermissions, garminUserId, mapGarmin, revokeGarmin, type GarminPush } from "./garmin";
import { fetchPolar, mapPolar, registerPolar, revokePolar } from "./polar";
import { fetchWhoop, mapWhoop, revokeWhoop } from "./whoop";
import type { ProviderView } from "@/components/app/integrations";

export interface Imported {
  activities: { external_id: string; date: string; startedAt: string | null; km: number | null; seconds: number; hr: number | null; device: string | null }[];
  metrics: { external_id: string; type: "resting_hr" | "hrv" | "sleep_duration"; value: number; unit: string; date: string }[];
}
/** Each provider needs a client ID and secret, plus the key that encrypts its tokens. */
export const isConfigured = (p: Provider) => Boolean(p.oauth && process.env[p.oauth.clientIdEnv] && process.env[p.oauth.clientSecretEnv] && env.tokenKey);
export const redirectUri = (id: ProviderId) => `${env.siteUrl}/api/integrations/${id}/callback`;

export const isOffered = async (p: Provider) => isConfigured(p) && flag(p.id as Flag);
/** Garmin does not sign its messages, so the secret is part of the address it sends them to. Shown to administrators only. */
export const garminWebhookToken = () => (env.tokenKey ? createHmac("sha256", env.tokenKey).update("garmin-webhook").digest("hex").slice(0, 40) : null);

const NOT_ON = "This connection has not been switched on yet. Until then, import your runs from files.";
const NEEDS_RUNS = "Garmin is connected, but activities are not shared with us. Reconnect and allow activities.";
export async function listProviders(userId: string): Promise<ProviderView[]> {
  const rows = await must(admin().from("integrations").select("*").eq("user_id", userId));
  return Promise.all(PROVIDERS.map(async (p) => {
    const row = rows.find((r) => r.provider === p.id), linked = row && row.connection_status !== "disconnected";
    const state = p.mode === "unavailable" ? "unavailable" : linked ? (row.connection_status as "connected") : (await isOffered(p)) ? "available" : "not_configured";
    return { id: p.id, name: p.name, brings: p.brings, state, push: Boolean(p.oauth?.push), lastSync: row?.last_sync_at ?? null, reason: p.reason ?? (state === "not_configured" ? NOT_ON : linked && row.last_error === "no_activity_permission" ? NEEDS_RUNS : null) };
  }));
}

async function tokenRequest(p: Provider, body: Record<string, string>) {
  const o = p.oauth!, id = process.env[o.clientIdEnv]!, secret = process.env[o.clientSecretEnv]!;
  const res = await fetch(process.env[`${p.id.toUpperCase()}_TOKEN_URL`] ?? o.token, {
    method: "POST", signal: AbortSignal.timeout(15_000),
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "application/json", ...(o.auth === "basic" ? { authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}` } : {}) },
    body: new URLSearchParams(o.auth === "basic" ? body : { ...body, client_id: id, client_secret: secret }),
  });
  if (!res.ok) throw Object.assign(new Error("token"), { code: `oauth_${res.status}` });
  return (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number; scope?: string; x_user_id?: number | string };
}
type Token = Awaited<ReturnType<typeof tokenRequest>>;
const storeToken = (id: string, t: Token) => must(admin().from("integration_credentials").upsert({
  integration_id: id, access_token_enc: encrypt(t.access_token, id), refresh_token_enc: t.refresh_token ? encrypt(t.refresh_token, id) : null,
  expires_at: t.expires_in ? new Date(Date.now() + t.expires_in * 1000).toISOString() : null, scopes: t.scope ?? null, updated_at: new Date().toISOString(),
}));

/** Status becomes "connected" only after a token was issued and a first read of the runner's account succeeded. */
export async function completeConnection(userId: string, id: ProviderId, code: string, verifier?: string) {
  const p = providerById(id)!;
  const token = await tokenRequest(p, { grant_type: "authorization_code", code, redirect_uri: redirectUri(id), ...(p.oauth!.pkce && verifier ? { code_verifier: verifier } : {}) });
  const account = id === "garmin" ? await garminUserId(token.access_token) : id === "polar" ? String(token.x_user_id ?? "") || null : null;
  if (id === "polar") await registerPolar(token.access_token, userId);
  const row = await must(admin().from("integrations").upsert({ user_id: userId, provider: id, connection_status: "disconnected", last_error: null, external_account_id: account }, { onConflict: "user_id,provider" }).select("id").single());
  await storeToken(row.id, token);
  await sync(userId, id);
}
const credentials = (integrationId: string) => must(admin().from("integration_credentials").select("*").eq("integration_id", integrationId).maybeSingle());
async function accessToken(integrationId: string, p: Provider) {
  const c = await credentials(integrationId);
  if (!c) throw Object.assign(new Error("no token"), { code: "oauth_401" });
  if (!c.expires_at || Date.parse(c.expires_at) > Date.now() + 600_000) return decrypt(c.access_token_enc, integrationId);
  if (!c.refresh_token_enc) throw Object.assign(new Error("expired"), { code: "oauth_401" });
  try {
    const t = await tokenRequest(p, { grant_type: "refresh_token", refresh_token: decrypt(c.refresh_token_enc, integrationId), ...(p.id === "whoop" ? { scope: "offline" } : {}) });
    await storeToken(integrationId, { ...t, refresh_token: t.refresh_token ?? decrypt(c.refresh_token_enc, integrationId) });
    return t.access_token;
  } catch (e) {
    // A refresh token works once. If another request used it a moment ago, its result is already stored.
    await new Promise((r) => setTimeout(r, 1500));
    const now = await credentials(integrationId);
    if (now && now.updated_at !== c.updated_at) return decrypt(now.access_token_enc, integrationId);
    throw e;
  }
}
/** Heart rate, sleep and recovery are kept only while the runner allows health information. */
async function storeAllowed(userId: string, id: ProviderId, data: Imported) {
  const consent = await must(admin().from("user_consents").select("granted").eq("user_id", userId).eq("consent_type", "health_data").maybeSingle());
  await storeImported(userId, id, consent?.granted ? data : { activities: data.activities.map((a) => ({ ...a, hr: null })), metrics: [] });
}
/** Reads new data. For a service that sends data to us, this checks that the connection still works and keeps its access alive. */
export async function sync(userId: string, id: ProviderId) {
  const p = providerById(id)!, db = admin();
  const row = await must(db.from("integrations").select("*").eq("user_id", userId).eq("provider", id).single());
  try {
    const token = await accessToken(row.id, p);
    if (id === "garmin") {
      if (!canReadRuns(await garminPermissions(token))) throw Object.assign(new Error("permission"), { code: "no_activity_permission" });
      await must(db.from("integrations").update({ connection_status: "connected", last_error: null }).eq("id", row.id));
      return 0;
    }
    const since = new Date(row.last_sync_at ? Date.parse(row.last_sync_at) - 3 * 86400_000 : Date.now() - 42 * 86400_000);
    const data = id === "polar" ? mapPolar(await fetchPolar(token)) : mapWhoop(await fetchWhoop(token, since));
    await storeAllowed(userId, id, data);
    await must(db.from("integrations").update({ connection_status: "connected", last_sync_at: new Date().toISOString(), last_error: null }).eq("id", row.id));
    return data.activities.length;
  } catch (e) {
    const code = (e as { code?: string }).code ?? "unknown";
    const expired = ["oauth_400", "oauth_401", "oauth_403", "api_401", "no_activity_permission"].includes(code);
    await db.from("integrations").update({ connection_status: expired ? "expired" : row.connection_status === "disconnected" ? "disconnected" : "error", last_error: code }).eq("id", row.id);
    await logError(`sync:${id}`, { code });
    throw e;
  }
}
/** Stores what Garmin sent. Messages about accounts we do not know are ignored. Safe to receive twice. */
export async function receiveGarmin(push: GarminPush) {
  const db = admin(), ids = [...new Set(Object.values(push).flatMap((v) => (Array.isArray(v) ? v.map((x) => x?.userId) : [])).filter((x): x is string => typeof x === "string"))];
  if (!ids.length) return;
  const rows = await must(db.from("integrations").select("*").eq("provider", "garmin").neq("connection_status", "disconnected").in("external_account_id", ids));
  for (const row of rows) {
    const id = row.external_account_id!, about = <T extends { userId: string }>(xs?: T[]) => (Array.isArray(xs) ? xs : []).filter((x) => x?.userId === id);
    if (about(push.deregistrations).length) {
      // Garmin can deliver this late, after the runner has connected again, so ask whether the current access still works.
      const alive = await accessToken(row.id, providerById("garmin")!).then(garminUserId).then((x) => x === id, () => false);
      if (!alive) { await forget(row.id); continue; }
    }
    const permissions = about(push.userPermissionsChange).at(-1)?.permissions;
    if (permissions) await must(db.from("integrations").update(canReadRuns(permissions) ? { connection_status: "connected", last_error: null } : { connection_status: "expired", last_error: "no_activity_permission" }).eq("id", row.id));
    const data = mapGarmin(push, id);
    if (!data.activities.length && !data.metrics.length) continue;
    await storeAllowed(row.user_id, "garmin", data);
    await must(db.from("integrations").update({ last_sync_at: new Date().toISOString() }).eq("id", row.id));
  }
}
/** Provider IDs are unique per runner and source, so syncing twice never duplicates anything. A corrected record replaces the old one. */
export async function storeImported(userId: string, source: ProviderId | "file_import", d: Imported) {
  const db = admin(), once = <T,>(xs: T[], key: (x: T) => string) => [...new Map(xs.map((x) => [key(x), x])).values()];
  const activities = once(d.activities, (a) => a.external_id), metrics = once(d.metrics, (m) => `${m.type}:${m.external_id}`);
  if (activities.length) await must(db.from("running_history").upsert(activities.map((a) => ({ user_id: userId, source, external_id: a.external_id, activity_date: a.date, started_at: a.startedAt, distance: a.km, duration_seconds: a.seconds, average_heart_rate: a.hr, device: a.device?.slice(0, 80) ?? null })), { onConflict: "user_id,source,external_id" }));
  if (metrics.length) await must(db.from("runner_metrics").upsert(metrics.map((m) => ({ user_id: userId, source, external_id: m.external_id, metric_type: m.type, numeric_value: m.value, unit: m.unit, measurement_type: "measured" as const, recorded_at: m.date })), { onConflict: "user_id,source,metric_type,external_id" }));
}
async function forget(integrationId: string) {
  const db = admin();
  await must(db.from("integration_credentials").delete().eq("integration_id", integrationId));
  await must(db.from("integrations").update({ connection_status: "disconnected", last_error: null, external_account_id: null }).eq("id", integrationId));
}
/** Ends access at the service first, then deletes our copy of the tokens whatever the service answered. */
export async function disconnect(userId: string, id: ProviderId) {
  const row = await must(admin().from("integrations").select("*").eq("user_id", userId).eq("provider", id).maybeSingle()), p = providerById(id)!;
  if (!row) return;
  if (row.connection_status !== "disconnected" && isConfigured(p)) {
    try {
      const token = await accessToken(row.id, p);
      if (id === "garmin") await revokeGarmin(token); else if (id === "whoop") await revokeWhoop(token); else if (id === "polar" && row.external_account_id) await revokePolar(token, row.external_account_id);
    } catch (e) { await logError(`revoke:${id}`, { code: (e as { code?: string }).code ?? "unknown" }); }
  }
  await forget(row.id);
}
export async function disconnectAll(userId: string) {
  for (const r of await must(admin().from("integrations").select("provider").eq("user_id", userId).neq("connection_status", "disconnected"))) await disconnect(userId, r.provider as ProviderId);
}
