import type { PainReport } from "./types";

export interface Checkin {
  checkin_date: string;
  sleep_duration: number | null;
  sleep_quality: number | null;
  energy_level: number | null;
  soreness_level: number | null;
  stress_level: number | null;
  recovery_rating: number | null;
  pain_reported: PainReport;
}
export type ReadinessBand = "low" | "moderate" | "good";
export interface Readiness { score: number; band: ReadinessBand; answered: number; drivers: string[] }

/** Self-report estimate, 0 to 100. Needs three answers, because fewer would be guesswork. */
export function readiness(c: Checkin): Readiness | null {
  const hours = c.sleep_duration == null ? null : Math.min(5, Math.max(1, 1 + ((c.sleep_duration - 4) / 4) * 4));
  const parts: [number | null, number, string][] = [
    [c.recovery_rating, 1.5, "recovery"], [c.energy_level, 1.25, "energy"],
    [c.soreness_level == null ? null : 6 - c.soreness_level, 1.25, "muscle soreness"],
    [c.sleep_quality, 1, "sleep quality"], [hours, 1, "sleep duration"],
    [c.stress_level == null ? null : 6 - c.stress_level, 0.75, "stress"],
  ];
  const known = parts.filter((p): p is [number, number, string] => p[0] != null);
  if (known.length < 3) return null;
  const weight = known.reduce((a, [, w]) => a + w, 0);
  const score = Math.round((known.reduce((a, [v, w]) => a + ((v - 1) / 4) * w, 0) / weight) * 100);
  return { score, band: score < 40 ? "low" : score < 65 ? "moderate" : "good", answered: known.length, drivers: known.filter(([v]) => v <= 2).map(([, , l]) => l) };
}
