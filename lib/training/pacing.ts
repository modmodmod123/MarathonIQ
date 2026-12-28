import { ENGINE } from "./config";
import { courseFactor, heightAtKm, type CourseProfile } from "./course";

export type PacingStrategy = "even" | "negative" | "conservative_start";
export const PACING: Record<PacingStrategy, { label: string; description: string; at: (km: number) => number }> = {
  even: { label: "Even pace", description: "The same pace throughout. The simplest plan, and hard to beat.", at: () => 1 },
  negative: { label: "Negative split", description: "The first half about 1% slower than average, the second half about 1% faster.", at: (km) => (km < 21.0975 ? 1.01 : 0.99) },
  conservative_start: { label: "Cautious start", description: "The first 5 km about 3% slower, then settle. A good choice for a first marathon.", at: (km) => (km < 5 ? 1.03 : 0.996) },
};
/** Estimated cumulative splits. They always add up to the planned finish time exactly. With a course, climbs get more time and descents less, for an even effort. */
export function splits(finishSeconds: number, strategy: PacingStrategy, step = 5, course: CourseProfile | null = null) {
  const total = ENGINE.marathonKm, pace = finishSeconds / total, slope = course ? courseFactor(course) : () => 1, shape = (km: number) => PACING[strategy].at(km) * slope(km);
  // Integrate in 100 m pieces, then normalise so rounding in the shape never changes the finish time.
  const cumulative = (to: number) => { let t = 0; for (let k = 0; k < to; k += 0.1) t += shape(k) * pace * Math.min(0.1, to - k); return t; };
  const scale = finishSeconds / cumulative(total);
  const marks = new Set<number>([21.0975, total]);
  for (let k = step; k < total; k += step) marks.add(k);
  let prevKm = 0, prevT = 0;
  return [...marks].sort((a, b) => a - b).map((km) => {
    const elapsed = Math.round(cumulative(km) * scale);
    const row = { km, elapsed, pace: Math.round((elapsed - prevT) / (km - prevKm)), climb: course ? Math.round(heightAtKm(course, km) - heightAtKm(course, prevKm)) : null };
    prevKm = km; prevT = elapsed;
    return row;
  });
}
/** Reminder times only. Amounts come from what the runner entered and practised. */
export function fuelSchedule(finishSeconds: number, intervalMinutes: number, carbsPerServing: number | null) {
  const out: { minute: number; km: number; carbs: number | null }[] = [];
  for (let m = intervalMinutes; m * 60 < finishSeconds - 600; m += intervalMinutes) out.push({ minute: m, km: Math.round(((m * 60) / finishSeconds) * ENGINE.marathonKm * 10) / 10, carbs: carbsPerServing });
  const hours = finishSeconds / 3600;
  return { items: out, carbsPerHour: carbsPerServing ? Math.round((out.length * carbsPerServing) / hours) : null };
}
