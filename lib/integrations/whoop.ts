import type { Imported } from "./service";

/** WHOOP developer API v2. Only scored records are used, because unscored ones have no reliable values. */
interface Page<T> { records?: T[]; next_token?: string | null }
export interface WhoopData {
  workouts: { id: string; start: string; end: string; timezone_offset?: string; sport_name?: string; score_state?: string; score?: { distance_meter?: number | null; average_heart_rate?: number } }[];
  recoveries: { cycle_id: number | string; created_at: string; score_state?: string; score?: { resting_heart_rate?: number; hrv_rmssd_milli?: number } }[];
  sleeps: { id: string; end: string; timezone_offset?: string; nap?: boolean; score_state?: string; score?: { stage_summary?: { total_light_sleep_time_milli?: number; total_slow_wave_sleep_time_milli?: number; total_rem_sleep_time_milli?: number } } }[];
}
async function pages<T>(path: string, token: string, since: Date): Promise<T[]> {
  const base = process.env.WHOOP_API_URL ?? "https://api.prod.whoop.com/developer/v2", out: T[] = [];
  let next: string | null | undefined;
  for (let n = 0; n < 20; n++) {
    const q = new URLSearchParams({ start: since.toISOString(), limit: "25", ...(next ? { nextToken: next } : {}) });
    const res = await fetch(`${base}${path}?${q}`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw Object.assign(new Error("whoop"), { code: `api_${res.status}` });
    const body = (await res.json()) as Page<T>;
    out.push(...(body.records ?? []));
    next = body.next_token;
    if (!next) break;
  }
  return out;
}
/** Ends our access at WHOOP itself, not only here. */
export async function revokeWhoop(token: string) {
  const res = await fetch(`${process.env.WHOOP_API_URL ?? "https://api.prod.whoop.com/developer/v2"}/user/access`, { method: "DELETE", headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw Object.assign(new Error("whoop"), { code: `api_${res.status}` });
}
export async function fetchWhoop(token: string, since: Date): Promise<WhoopData> {
  const [workouts, recoveries, sleeps] = await Promise.all([
    pages<WhoopData["workouts"][number]>("/activity/workout", token, since), pages<WhoopData["recoveries"][number]>("/recovery", token, since), pages<WhoopData["sleeps"][number]>("/activity/sleep", token, since),
  ]);
  return { workouts, recoveries, sleeps };
}
/** Local calendar date, using the offset WHOOP recorded with the activity. */
function localDate(iso: string, offset = "+00:00") {
  const m = /^([+-])(\d{2}):(\d{2})$/.exec(offset);
  const shift = m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
  return new Date(Date.parse(iso) + shift * 60_000).toISOString().slice(0, 10);
}
export function mapWhoop(d: WhoopData): Imported {
  const scored = <T extends { score_state?: string }>(xs: T[]) => xs.filter((x) => x.score_state === "SCORED");
  return {
    activities: scored(d.workouts).filter((w) => /running|jogging/i.test(w.sport_name ?? "")).flatMap((w) => {
      const seconds = Math.round((Date.parse(w.end) - Date.parse(w.start)) / 1000), m = w.score?.distance_meter;
      return seconds < 60 ? [] : [{ external_id: String(w.id), startedAt: new Date(w.start).toISOString(), date: localDate(w.start, w.timezone_offset), km: m && m > 100 ? Math.round(m / 10) / 100 : null, seconds, hr: w.score?.average_heart_rate ? Math.round(w.score.average_heart_rate) : null, device: null }];
    }),
    metrics: [
      ...scored(d.recoveries).flatMap((r) => [
        ...(r.score?.resting_heart_rate ? [{ external_id: String(r.cycle_id), type: "resting_hr" as const, value: Math.round(r.score.resting_heart_rate), unit: "bpm", date: r.created_at.slice(0, 10) }] : []),
        ...(r.score?.hrv_rmssd_milli ? [{ external_id: String(r.cycle_id), type: "hrv" as const, value: Math.round(r.score.hrv_rmssd_milli), unit: "ms", date: r.created_at.slice(0, 10) }] : []),
      ]),
      ...scored(d.sleeps).filter((s) => !s.nap).flatMap((s) => {
        const t = s.score?.stage_summary;
        const h = t ? ((t.total_light_sleep_time_milli ?? 0) + (t.total_slow_wave_sleep_time_milli ?? 0) + (t.total_rem_sleep_time_milli ?? 0)) / 3_600_000 : 0;
        return h > 0 ? [{ external_id: String(s.id), type: "sleep_duration" as const, value: Math.round(h * 10) / 10, unit: "h", date: localDate(s.end, s.timezone_offset) }] : [];
      }),
    ],
  };
}
