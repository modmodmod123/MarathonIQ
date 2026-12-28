/** Reads GPX and TCX exports. Parsed with a strict tag scanner: no XML entities are expanded and nothing external is loaded. */
export interface ActivityFile { startedAt: string; km: number | null; seconds: number; hr: number | null }
/** Runs sent to the server at a time. */
export const IMPORT_BATCH = 100;
export class ActivityFileError extends Error {}

const all = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<(?:\\w+:)?${tag}(?:\\s[^>]*)?>([^<]*)</(?:\\w+:)?${tag}>`, "g"))].map((m) => m[1].trim());
const mean = (n: number[]) => (n.length ? Math.round(n.reduce((a, b) => a + b, 0) / n.length) : null);
const R = 6371.0088, rad = (d: number) => (d * Math.PI) / 180;
const haversine = (a: [number, number], b: [number, number]) => {
  const h = Math.sin(rad(b[0] - a[0]) / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(rad(b[1] - a[1]) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};
export function parseActivityFile(text: string): ActivityFile {
  if (/<!(DOCTYPE|ENTITY)/i.test(text)) throw new ActivityFileError("This file contains content we do not accept.");
  const tcx = /<TrainingCenterDatabase[\s>]/.test(text), gpx = /<gpx[\s>]/.test(text);
  if (!tcx && !gpx) throw new ActivityFileError("Choose a FIT, TCX, GPX or ZIP file from your watch or app.");
  if (tcx) {
    const sport = /<Activity\s+Sport="([^"]*)"/.exec(text)?.[1];
    if (sport && sport !== "Running" && sport !== "Other") throw new ActivityFileError(`This is a ${sport.toLowerCase()} activity. Only runs can be imported.`);
    if ((text.match(/<Activity\s/g) ?? []).length > 1) throw new ActivityFileError("This file holds several activities. Export one run at a time.");
    const laps = text.split(/<Lap[\s>]/).slice(1);
    const seconds = Math.round(laps.reduce((a, l) => a + Number(all(l.split("<Track>")[0], "TotalTimeSeconds")[0] ?? 0), 0));
    const metres = laps.reduce((a, l) => a + Number(all(l.split("<Track>")[0], "DistanceMeters")[0] ?? 0), 0);
    const startedAt = all(text, "Id")[0] ?? all(text, "Time")[0];
    const hr = [...text.matchAll(/<HeartRateBpm[^>]*>\s*<Value>(\d+)<\/Value>/g)].map((m) => Number(m[1]));
    return checked({ startedAt, km: metres > 0 ? metres / 1000 : null, seconds, hr: mean(hr) });
  }
  const points = [...text.matchAll(/<trkpt\s+([^>]*)>([\s\S]*?)<\/trkpt>/g)].map(([, attrs, body]) => ({
    at: [Number(/lat="([^"]+)"/.exec(attrs)?.[1]), Number(/lon="([^"]+)"/.exec(attrs)?.[1])] as [number, number], time: Date.parse(all(body, "time")[0] ?? ""), hr: Number(all(body, "hr")[0] ?? NaN),
  })).filter((p) => p.at.every(Number.isFinite));
  if (points.length < 2 || !Number.isFinite(points[0].time)) throw new ActivityFileError("This file has no timed track, so we cannot work out your run.");
  let km = 0;
  for (let n = 1; n < points.length; n++) km += haversine(points[n - 1].at, points[n].at);
  return checked({ startedAt: new Date(points[0].time).toISOString(), km, seconds: Math.round((points.at(-1)!.time - points[0].time) / 1000), hr: mean(points.map((p) => p.hr).filter(Number.isFinite)) });
}
/** Rejects anything that cannot be a real run. Used where a file is read, and again on the server. */
export function checked(f: ActivityFile): ActivityFile {
  if (!f.startedAt || Number.isNaN(Date.parse(f.startedAt)) || Date.parse(f.startedAt) > Date.now() + 86_400_000) throw new ActivityFileError("This file has no valid start time.");
  if (!(f.seconds >= 60 && f.seconds <= 172_800)) throw new ActivityFileError("This run is shorter than a minute or longer than two days.");
  const km = f.km == null ? null : Math.round(f.km * 100) / 100;
  if (km != null && (km <= 0.1 || km > 250 || f.seconds / km < 120)) throw new ActivityFileError("The distance in this file does not look like a run.");
  return { startedAt: new Date(f.startedAt).toISOString(), km, seconds: f.seconds, hr: f.hr != null && f.hr >= 40 && f.hr <= 230 ? f.hr : null };
}
