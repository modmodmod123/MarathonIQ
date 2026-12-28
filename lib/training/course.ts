import { ENGINE } from "./config";
import type { Terrain } from "./types";

/** A course as heights in metres at the start, at every kilometre, and at the finish: 44 values. */
export interface CourseProfile { heights: number[]; up: number; down: number }
export class CourseError extends Error {}

const MARKS = [...Array(43).keys(), ENGINE.marathonKm];
export const COURSE_POINTS = MARKS.length;
const rad = (d: number) => (d * Math.PI) / 180;
const kmBetween = (a: Point, b: Point) => {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(h)));
};
interface Point { lat: number; lon: number; ele: number }

/**
 * Reads the GPX route many races publish. Runs in the browser: only the heights are kept, never the route.
 * Heights are smoothed over about 300 m, because raw GPS heights would add climbs that are not there.
 */
export function parseCourse(text: string): CourseProfile {
  if (/<!(DOCTYPE|ENTITY)/i.test(text)) throw new CourseError("This file contains content we do not accept.");
  if (!/<gpx[\s>]/.test(text)) throw new CourseError("Choose a GPX file of the course. Many races publish one on their website.");
  const tag = /<trkpt[\s>]/.test(text) ? "trkpt" : "rtept", points: Point[] = [];
  let seen = 0;
  for (const part of text.split(`<${tag}`).slice(1)) {
    const end = part.indexOf(">"), attrs = part.slice(0, end), ele = /<ele>\s*(-?[\d.]+)/.exec(part.slice(end, end + 600));
    const lat = Number(/lat=["']([^"']+)/.exec(attrs)?.[1]), lon = Number(/lon=["']([^"']+)/.exec(attrs)?.[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    seen++;
    if (ele && Number.isFinite(Number(ele[1]))) points.push({ lat, lon, ele: Number(ele[1]) });
  }
  if (seen < 50) throw new CourseError("This file has no usable route in it.");
  if (points.length < seen * 0.9) throw new CourseError("This file shows the route but not its heights. Look for a version with elevation, or choose how hilly the course is instead.");
  const at = [0];
  for (let n = 1; n < points.length; n++) at.push(at[n - 1] + kmBetween(points[n - 1], points[n]));
  const total = at.at(-1)!;
  if (total < 41 || total > 44.5) throw new CourseError(`This route is ${Math.round(total * 10) / 10} km long. Choose the file for the full marathon.`);
  // Stretch small measuring differences so the file ends at exactly 42.195 km, then read a height every 100 m.
  const scale = total / ENGINE.marathonKm, step = 0.1, raw: number[] = [];
  let i = 0;
  const heightAt = (km: number) => {
    const d = Math.min(total, km * scale);
    while (i < at.length - 2 && at[i + 1] < d) i++;
    const span = at[i + 1] - at[i];
    return points[i].ele + (points[i + 1].ele - points[i].ele) * (span > 0 ? Math.min(1, (d - at[i]) / span) : 0);
  };
  for (let km = 0; km < ENGINE.marathonKm; km += step) raw.push(heightAt(km));
  raw.push(heightAt(ENGINE.marathonKm));
  const smooth = raw.map((_, n) => { const w = raw.slice(Math.max(0, n - 1), n + 2); return w.reduce((a, b) => a + b, 0) / w.length; });
  let up = 0, down = 0;
  for (let n = 1; n < smooth.length; n++) { const d = smooth[n] - smooth[n - 1]; if (d > 0) up += d; else down -= d; }
  const heights = MARKS.map((km) => Math.round(smooth[Math.min(smooth.length - 1, Math.round(km / step))]));
  if (heights.some((h) => h < -450 || h > 6000)) throw new CourseError("The heights in this file do not look right.");
  return { heights, up: Math.round(up), down: Math.round(down) };
}

/** Our own bands for total climb. They only choose wording and hill sessions. */
export const terrainOf = (c: CourseProfile): Terrain => (c.up < 150 ? "flat" : c.up < 240 ? "rolling" : "hilly");
export const netChange = (c: CourseProfile) => c.heights.at(-1)! - c.heights[0];
export function heightAtKm(c: CourseProfile, km: number) {
  const n = Math.min(COURSE_POINTS - 2, Math.floor(km)), from = MARKS[n], to = MARKS[n + 1];
  return c.heights[n] + ((c.heights[n + 1] - c.heights[n]) * (Math.min(km, ENGINE.marathonKm) - from)) / (to - from);
}

/** Energy cost of running on a slope compared with the flat (Minetti et al., 2002). */
const minetti = (i: number) => (155.4 * i ** 5 - 30.4 * i ** 4 - 43.3 * i ** 3 + 46.3 * i ** 2 + 19.5 * i + 3.6) / 3.6;
/**
 * How much slower or faster a kilometre is at the same effort. Runners cannot use all the energy a descent saves,
 * so only half of it is counted. That half is our own cautious assumption.
 */
export function slopeFactor(grade: number) {
  const c = minetti(Math.max(-0.15, Math.min(0.15, grade)));
  return c < 1 ? 1 - (1 - c) / 2 : c;
}
/** Pace multiplier at any point of the course. Averages the slope over each kilometre. */
export const courseFactor = (c: CourseProfile) => {
  const factors = MARKS.slice(1).map((km, n) => slopeFactor((c.heights[n + 1] - c.heights[n]) / ((km - MARKS[n]) * 1000)));
  return (km: number) => factors[Math.min(factors.length - 1, Math.floor(km + 1e-9))];
};
/** Extra time the climbs cost over a flat course at the same effort, as a share of the finish time. */
export function courseCost(c: CourseProfile) {
  const f = courseFactor(c);
  let sum = 0;
  MARKS.slice(1).forEach((km, n) => { sum += f(n) * (km - MARKS[n]); });
  return Math.max(0, sum / ENGINE.marathonKm - 1);
}
