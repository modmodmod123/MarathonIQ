import type { Imported } from "./service";

/** Garmin Connect Developer Program. Starter access is push only: Garmin sends summaries to our webhook after each watch sync. */
const API = () => process.env.GARMIN_API_URL ?? "https://apis.garmin.com/wellness-api/rest";
async function call(path: string, token: string, method = "GET") {
  const res = await fetch(`${API()}${path}`, { method, headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw Object.assign(new Error("garmin"), { code: `api_${res.status}` });
  return res;
}
export const garminUserId = async (token: string) => {
  const id = ((await (await call("/user/id", token)).json()) as { userId?: string }).userId;
  if (!id) throw Object.assign(new Error("garmin"), { code: "no_account" });
  return id;
};
/** The runner chooses what to share on Garmin's own page. Without activities there is nothing useful to connect. */
export const canReadRuns = (permissions: string[]) => permissions.includes("ACTIVITY_EXPORT");
export const garminPermissions = async (token: string) => ((await (await call("/user/permissions", token)).json()) as { permissions?: string[] }).permissions ?? [];
export const revokeGarmin = async (token: string) => { await call("/user/registration", token, "DELETE"); };

type Item = { userId: string };
export interface GarminPush {
  activities?: (Item & { summaryId?: string; activityId?: number | string; activityType: string; startTimeInSeconds: number; startTimeOffsetInSeconds?: number; durationInSeconds: number; distanceInMeters?: number; averageHeartRateInBeatsPerMinute?: number; deviceName?: string })[];
  dailies?: (Item & { calendarDate?: string; restingHeartRateInBeatsPerMinute?: number })[];
  sleeps?: (Item & { calendarDate?: string; deepSleepDurationInSeconds?: number; lightSleepDurationInSeconds?: number; remSleepInSeconds?: number })[];
  hrv?: (Item & { calendarDate?: string; lastNightAvg?: number })[];
  deregistrations?: Item[];
  userPermissionsChange?: (Item & { permissions?: string[] })[];
}
/** RUNNING, TRAIL_RUNNING, ULTRA_RUN and so on, but not transitions between sports or wheelchair pushes. */
const isRun = (type: string) => /(^|_)(RUNNING|RUN)$/.test(type) && !type.startsWith("WHEELCHAIR");
const between = (n: number | undefined, lo: number, hi: number): n is number => typeof n === "number" && n >= lo && n <= hi;
const day = (d?: string): d is string => /^\d{4}-\d\d-\d\d$/.test(d ?? "");

/** One runner's part of a message. Values Garmin leaves out stay out. */
export function mapGarmin(p: GarminPush, userId: string): Imported {
  const mine = <T extends Item>(xs?: T[]) => (Array.isArray(xs) ? xs : []).filter((x) => x?.userId === userId);
  return {
    activities: mine(p.activities).filter((a) => isRun(String(a.activityType)) && between(a.startTimeInSeconds, 1e9, 1e10) && between(a.durationInSeconds, 60, 172_800)).map((a) => ({
      external_id: String(a.activityId ?? a.summaryId ?? a.startTimeInSeconds), startedAt: new Date(a.startTimeInSeconds * 1000).toISOString(),
      date: new Date((a.startTimeInSeconds + (a.startTimeOffsetInSeconds ?? 0)) * 1000).toISOString().slice(0, 10),
      km: between(a.distanceInMeters, 100, 250_000) ? Math.round(a.distanceInMeters / 10) / 100 : null, seconds: Math.round(a.durationInSeconds),
      hr: between(a.averageHeartRateInBeatsPerMinute, 40, 230) ? Math.round(a.averageHeartRateInBeatsPerMinute) : null, device: a.deviceName ?? null,
    })),
    metrics: [
      ...mine(p.dailies).flatMap((d) => (day(d.calendarDate) && between(d.restingHeartRateInBeatsPerMinute, 25, 130) ? [{ external_id: d.calendarDate, type: "resting_hr" as const, value: d.restingHeartRateInBeatsPerMinute, unit: "bpm", date: d.calendarDate }] : [])),
      ...mine(p.hrv).flatMap((d) => (day(d.calendarDate) && between(d.lastNightAvg, 1, 300) ? [{ external_id: d.calendarDate, type: "hrv" as const, value: Math.round(d.lastNightAvg), unit: "ms", date: d.calendarDate }] : [])),
      ...mine(p.sleeps).flatMap((d) => {
        const h = ((d.deepSleepDurationInSeconds ?? 0) + (d.lightSleepDurationInSeconds ?? 0) + (d.remSleepInSeconds ?? 0)) / 3600;
        return day(d.calendarDate) && h > 0 && h <= 24 ? [{ external_id: d.calendarDate, type: "sleep_duration" as const, value: Math.round(h * 10) / 10, unit: "h", date: d.calendarDate }] : [];
      }),
    ],
  };
}
