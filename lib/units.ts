export type Units = "metric" | "imperial";
export const KM_PER_MILE = 1.609344;

export const toDisplayDistance = (km: number, u: Units) => (u === "metric" ? km : km / KM_PER_MILE);
export const fromDisplayDistance = (d: number, u: Units) => (u === "metric" ? d : d * KM_PER_MILE);
export const toDisplayPace = (secPerKm: number, u: Units) => (u === "metric" ? secPerKm : secPerKm * KM_PER_MILE);
export const fromDisplayPace = (sec: number, u: Units) => (u === "metric" ? sec : sec / KM_PER_MILE);
export const distanceUnit = (u: Units) => (u === "metric" ? "km" : "mi");
const trim = (n: number, dp: number) => String(Number(n.toFixed(dp)));

export const formatDistance = (km: number | null | undefined, u: Units, dp = 1) => (km == null ? "–" : `${trim(toDisplayDistance(km, u), dp)} ${distanceUnit(u)}`);
/** Heights and temperatures, in the units that go with the runner's distances. */
export const formatHeight = (m: number, u: Units) => (u === "metric" ? `${Math.round(m).toLocaleString("en-GB")} m` : `${Math.round(m / 0.3048).toLocaleString("en-GB")} ft`);
export const formatTemperature = (c: number, u: Units) => (u === "metric" ? `${Math.round(c)}°C`.replace("-", "−") : `${Math.round(c * 1.8 + 32)}°F`.replace("-", "−"));
/** 1:05:09 or 5:09 */
export function formatClock(seconds: number) {
  const s = Math.round(seconds), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
}
export function formatDuration(seconds: number | null | undefined) {
  if (seconds == null) return "–";
  const m = Math.round(seconds / 60);
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;
}
export const formatPace = (secPerKm: number | null | undefined, u: Units) => (secPerKm == null ? "–" : `${formatClock(toDisplayPace(secPerKm, u))} /${distanceUnit(u)}`);
export const formatPaceRange = (min: number | null, max: number | null, u: Units) =>
  min == null || max == null ? null : `${formatClock(toDisplayPace(min, u))}–${formatClock(toDisplayPace(max, u))} /${distanceUnit(u)}`;

/** Accepts h:mm:ss, mm:ss, or whole minutes where `bare` says so. Returns null for anything malformed. */
export function parseClock(text: string, bare: "minutes" | "reject" = "reject"): number | null {
  const t = text.trim();
  if (/^\d+$/.test(t)) return bare === "minutes" ? Number(t) * 60 : null;
  const m = /^(?:(\d{1,2}):)?(\d{1,3}):(\d{2})$/.exec(t);
  if (!m) return null;
  const [h, min, s] = [Number(m[1] ?? 0), Number(m[2]), Number(m[3])];
  if (s > 59 || (m[1] != null && min > 59)) return null;
  return h * 3600 + min * 60 + s;
}
/** Instructions are written in km, and altitudes as "at 2240 m". Convert the numbers when a runner prefers miles. Repetitions such as 800 m stay as they are. */
export const localiseText = (text: string, u: Units) => {
  const heights = text.replace(/\b(at) (\d{4}) m\b/gi, (_, at, n) => `${at} ${formatHeight(Number(n), u)}`);
  return u === "metric" ? heights : heights.replace(/(\d+(?:\.\d+)?) km\b/g, (_, n) => `${trim(Number(n) / KM_PER_MILE, 1)} mi`);
};
