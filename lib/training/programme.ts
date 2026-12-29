import { addDays, diffDays, mondayOf, weekday } from "./dates";

export const PROGRAMMES = [12, 16, 20, 24, 26, 52] as const;
export function weeksUntil(today: string, raceDate: string, continuing = false) {
  // Starting on Friday or later leaves almost nothing of the week, so a new plan counts from next Monday.
  const first = !continuing && weekday(today) >= 4 ? addDays(mondayOf(today), 7) : mondayOf(today);
  return Math.floor(diffDays(first, mondayOf(raceDate)) / 7) + 1;
}
