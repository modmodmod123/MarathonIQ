import type { Imported } from "./service";

/** Polar AccessLink API v3. It returns the last 30 days, and only runs uploaded after the runner connected. */
export interface PolarData {
  exercises: { id: string; device?: string; start_time: string; start_time_utc_offset?: number; duration: string; distance?: number; heart_rate?: { average?: number }; sport?: string; detailed_sport_info?: string }[];
  nights: { date?: string; light_sleep?: number; deep_sleep?: number; rem_sleep?: number; unrecognized_sleep_stage?: number }[];
  recharges: { date?: string; heart_rate_variability_avg?: number }[];
}
async function call(path: string, token: string, init: { method?: string; body?: string } = {}) {
  return fetch(`${process.env.POLAR_API_URL ?? "https://www.polaraccesslink.com/v3"}${path}`, { ...init, headers: { authorization: `Bearer ${token}`, accept: "application/json", ...(init.body ? { "content-type": "application/json" } : {}) }, signal: AbortSignal.timeout(15_000) });
}
const failed = (res: Response) => Object.assign(new Error("polar"), { code: `api_${res.status}` });
async function read<T>(path: string, token: string): Promise<T | null> {
  const res = await call(path, token);
  if (res.status === 204 || res.status === 404) return null; // Nothing recorded, or the watch does not measure it.
  if (!res.ok) throw failed(res);
  return (await res.json()) as T;
}
/** Polar needs each runner registered once. 409 means this was already done. */
export async function registerPolar(token: string, memberId: string) {
  const res = await call("/users", token, { method: "POST", body: JSON.stringify({ "member-id": memberId }) });
  if (!res.ok && res.status !== 409) throw failed(res);
}
export async function revokePolar(token: string, accountId: string) {
  const res = await call(`/users/${encodeURIComponent(accountId)}`, token, { method: "DELETE" });
  if (!res.ok) throw failed(res);
}
export async function fetchPolar(token: string): Promise<PolarData> {
  const [exercises, sleep, recharge] = await Promise.all([read<PolarData["exercises"]>("/exercises", token), read<{ nights?: PolarData["nights"] }>("/users/sleep", token), read<{ recharges?: PolarData["recharges"] }>("/users/nightly-recharge", token)]);
  return { exercises: exercises ?? [], nights: sleep?.nights ?? [], recharges: recharge?.recharges ?? [] };
}
/** ISO 8601 durations such as PT1H2M3.5S. */
export function isoSeconds(d: string) {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?$/.exec(d);
  return m ? Math.round(Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)) : 0;
}
export function mapPolar(d: PolarData): Imported {
  return {
    activities: d.exercises.flatMap((e) => {
      const sport = e.detailed_sport_info || e.sport || "", seconds = isoSeconds(e.duration), hr = e.heart_rate?.average, start = Date.parse(`${e.start_time}Z`);
      if (!/RUNNING|JOGGING/.test(sport) || /WATER/.test(sport) || seconds < 60 || Number.isNaN(start)) return [];
      return [{
        external_id: String(e.id), date: e.start_time.slice(0, 10), startedAt: new Date(start - (e.start_time_utc_offset ?? 0) * 60_000).toISOString(),
        km: e.distance && e.distance > 100 ? Math.round(e.distance / 10) / 100 : null, seconds, hr: hr && hr >= 40 && hr <= 230 ? Math.round(hr) : null, device: e.device ?? null,
      }];
    }),
    metrics: [
      ...d.recharges.flatMap((r) => (r.date && r.heart_rate_variability_avg ? [{ external_id: r.date, type: "hrv" as const, value: Math.round(r.heart_rate_variability_avg), unit: "ms", date: r.date }] : [])),
      ...d.nights.flatMap((n) => {
        const h = ((n.light_sleep ?? 0) + (n.deep_sleep ?? 0) + (n.rem_sleep ?? 0) + (n.unrecognized_sleep_stage ?? 0)) / 3600;
        return n.date && h > 0 ? [{ external_id: n.date, type: "sleep_duration" as const, value: Math.round(h * 10) / 10, unit: "h", date: n.date }] : [];
      }),
    ],
  };
}
