import "server-only";
import { knownRace } from "@/lib/race/catalogue";
import { climateAt, placeById, placeLabel } from "@/lib/race/places";
import { netChange, type CourseProfile } from "@/lib/training/course";
import { heatOf, heatStress, RACE } from "@/lib/training/race";
import type { RaceConditions, Terrain } from "@/lib/training/types";
import { courseSchema } from "@/lib/validation/training";
import type { Database } from "@/types/database";

type Goal = Pick<Database["public"]["Tables"]["marathon_goals"]["Row"], "race_date" | "race_place_id" | "race_key" | "race_start_time" | "course_terrain" | "course_profile" | "target_finish_seconds">;

/** Hours ahead of UTC in a time zone when it is `time` there on `date`. */
export function utcOffset(timeZone: string, date: string, time = "12:00") {
  const wall = (ms: number) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(ms).map((x) => [x.type, x.value]));
    return Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
  };
  const local = Date.parse(`${date}T${time}:00Z`), guess = wall(local) - local;
  return (wall(local - guess) - (local - guess)) / 3_600_000;
}
export const courseOf = (goal: Pick<Goal, "course_profile">): CourseProfile | null => courseSchema.safeParse(goal.course_profile).data ?? null;

/** What we know about the race the runner chose. Null when they have told us nothing beyond its name. */
export function raceConditions(goal: Goal, homeZone: string): RaceConditions | null {
  const place = placeById(goal.race_place_id), known = knownRace(goal.race_key), course = courseOf(goal), terrain = goal.course_terrain as Terrain | null;
  if (!place && !terrain && !course) return null;
  const startTime = goal.race_start_time ?? RACE.defaultStart, startKnown = goal.race_start_time != null;
  let weather: RaceConditions["weather"] = null, shift: number | null = null;
  if (place) {
    const offset = utcOffset(place.timeZone, goal.race_date, startTime), climate = climateAt(place, Number(goal.race_date.slice(5, 7)));
    try {
      const gap = offset - utcOffset(homeZone, goal.race_date, startTime);
      // Across the date line the body clock takes the shorter way round.
      shift = gap > 12 ? gap - 24 : gap < -12 ? gap + 24 : gap;
    } catch { shift = null; }
    if (climate) {
      const [h, m] = startTime.split(":").map(Number), solar = h + m / 60 - offset + place.lon / 15, length = Math.min(7, (goal.target_finish_seconds ?? 16_200) / 3600);
      const temps = [0, 0.25, 0.5, 0.75, 1].map((x) => climate.temperature(solar + x * length)), warmest = Math.max(...temps), stress = heatStress(warmest, Math.min(climate.dewPoint, warmest));
      weather = { start: temps[0], later: temps[4], stress, heat: heatOf(stress, warmest), wet: climate.rain >= 3, windy: climate.wind >= 6 };
    }
  }
  const net = course ? netChange(course) : null;
  return { place: place && placeLabel(place), terrain, climb: course?.up ?? null, net, downhill: net != null ? net <= RACE.downhillNet : Boolean(known?.downhill), weather, altitude: place?.altitude ?? null, shift, startTime, startKnown };
}
