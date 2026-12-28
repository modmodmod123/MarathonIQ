import { addDays, diffDays } from "./dates";
import type { Heat, PlannedWorkout, RaceConditions, RunnerInput, Terrain, WorkoutType } from "./types";
import { formatHeight, formatTemperature, type Units } from "@/lib/units";

/**
 * Everything that makes one marathon different from another: hills, heat, altitude and time zone.
 * It changes which sessions are chosen and how they are described. It never adds distance or hard days, so every safety limit still holds.
 *
 * Sources, each used cautiously and always shown as an estimate:
 *   Heat      Ely et al. 2007 (marathon times by wet-bulb globe temperature); Racinais et al. 2015 (consensus on training and competing in the heat).
 *   Altitude  About 2.7% slower per 1,000 m in endurance races; Chapman et al. 2013 (arriving about 14 days before).
 *   Jet lag   Janse van Rensburg et al. 2021 (about a day per time zone going east, half a day going west, from three zones).
 */
export const RACE = {
  defaultStart: "09:00",
  /** Upper limits of the cool and mild bands and of the warm one, as wet-bulb globe temperature in °C. */
  heat: { cool: 10, warm: 20, hot: 23, coldAir: 2 },
  /** Extra time in warm and hot races. Ely found leading men about 2% slower at 20 to 25 °C than at 10 to 15 °C, and 2.8% slower than at 5 to 10 °C. Slower runners usually lose more. */
  heatCost: { cold: 0, cool: 0, mild: 0, warm: 0.02, hot: 0.028 } satisfies Record<Heat, number>,
  altitudeFrom: 1000, altitudeArrivalFrom: 1500, altitudeCostPerKm: 0.027,
  jetLagFrom: 3,
  downhillNet: -100,
} as const;

/** Estimated wet-bulb globe temperature in moderate sun and light wind, from air temperature and dew point (Australian Bureau of Meteorology approximation). */
export const heatStress = (t: number, dew: number) => 0.567 * t + 0.393 * 6.105 * Math.exp((17.27 * dew) / (237.7 + dew)) + 3.94;
export const heatOf = (stress: number, warmestAir: number): Heat =>
  warmestAir < RACE.heat.coldAir ? "cold" : stress < RACE.heat.cool ? "cool" : stress < RACE.heat.warm ? "mild" : stress < RACE.heat.hot ? "warm" : "hot";

const isHot = (r: RaceConditions) => r.weather?.heat === "warm" || r.weather?.heat === "hot";
const hasHills = (r: RaceConditions) => r.terrain === "hilly" || r.terrain === "rolling";
const high = (r: RaceConditions) => (r.altitude ?? 0) >= RACE.altitudeFrom;
/** A change of clock big enough to cause jet lag. */
export const jetLagged = (r: RaceConditions) => Math.abs(r.shift ?? 0) >= RACE.jetLagFrom;
/** Days to adjust: a day per hour going east, half a day going west. */
export const adjustDays = (shift: number) => Math.ceil(shift > 0 ? shift : -shift / 2);
export const hours = (n: number) => `${Number(Math.abs(n).toFixed(2))} ${Math.abs(n) === 1 ? "hour" : "hours"}`;
/** Clock time at home when it is `time` at the race. */
export function homeClock(time: string, shift: number) {
  const [h, m] = time.split(":").map(Number), t = (((h * 60 + m - Math.round(shift * 60)) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
}

/** Time these conditions are likely to add to a finish time set on a flat, cool, sea-level course. `slope` comes from a course file. */
export function conditionCosts(r: RaceConditions, seconds: number, slope = 0) {
  const out: { label: string; seconds: number }[] = [];
  const add = (label: string, share: number) => { const s = Math.round((seconds * share) / 60) * 60; if (s >= 60) out.push({ label, seconds: s }); };
  add("climbs", slope);
  if (r.weather) add("heat", RACE.heatCost[r.weather.heat]);
  if (high(r)) add("altitude", (RACE.altitudeCostPerKm * r.altitude!) / 1000);
  return out;
}

/** Hill sessions go into the marathon-specific weeks when the course asks for them. Beginners get rolling long runs instead. */
export function tuneRotation(rotation: WorkoutType[], phase: PlannedWorkout["phase"], input: RunnerInput): WorkoutType[] {
  const r = input.goal.race;
  if (!r || !hasHills(r) || phase !== "specific" || input.experience === "beginner" || input.limitation !== "none") return rotation;
  // A rolling course adds one hill session to each cycle of key sessions. A hilly one adds one for every two others.
  if (r.terrain === "rolling") return [...rotation, "hills"];
  return rotation.flatMap((t, n): WorkoutType[] => (n % 2 === 0 ? [t, "hills"] : [t]));
}

const TERRAIN_WORD: Record<Terrain, string> = { flat: "flat", rolling: "rolling", hilly: "hilly" };
/** Adds what this race asks for to the sessions it matters in. Distances, paces and days stay exactly as they were. */
export function tuneWorkouts(workouts: PlannedWorkout[], input: RunnerInput): { workouts: PlannedWorkout[]; focus: string[] } {
  const r = input.goal.race, { raceDate } = input.goal;
  if (!r) return { workouts, focus: [] };
  const careful = input.limitation !== "none", inside = input.treadmillOnly, focus: string[] = [];
  const longs = workouts.filter((w) => w.workout_type === "long" && (w.phase === "specific" || w.phase === "peak"));
  const inWindow = longs.filter((w) => { const d = diffDays(w.scheduled_date, raceDate); return d >= 18 && d <= 45; });
  const rehearsal = inWindow.reduce<PlannedWorkout | null>((a, w) => (!a || w.target_distance! >= a.target_distance! ? w : a), null);
  const used = { hills: false, flat: false, down: false, heat: false, high: false };

  const out = workouts.map((w) => {
    const d = diffDays(w.scheduled_date, raceDate), late = w.phase === "specific" || w.phase === "peak", notes: string[] = [];
    if (w.workout_type === "race") return raceSession(w, r);
    if (w.workout_type === "long" && late) {
      if (hasHills(r) && !careful) {
        used.hills = true;
        notes.push(inside ? `Your race is ${TERRAIN_WORD[r.terrain!]}. Set a 2 to 3% incline for 5 minutes in every 20, and slow down so the effort stays easy.`
          : `Your race is ${TERRAIN_WORD[r.terrain!]}. Choose a route with climbs, run them by effort, and let the pace slip on the way up.`);
      }
      if (r.terrain === "flat") { used.flat = true; if (!inside) notes.push("Your race is flat, so choose a flat, uninterrupted route and get used to holding one rhythm."); }
      if (r.downhill && !careful && !inside) { used.down = true; notes.push("The finish is much lower than the start, which is hard on the thighs. Include some gentle downhill running with short, quick steps."); }
    }
    if (w.workout_type === "marathon_pace" && late && high(r)) { used.high = true; notes.push(`Learn how this effort feels, not only the pace. At ${r.altitude} m the same effort will be slower.`); }
    // The main adaptations to heat take one to two weeks, so practice sits in the last fortnight, on easy days only.
    if (w.workout_type === "easy" && isHot(r) && d >= 3 && d <= 16 && !careful && !inside) {
      used.heat = true;
      notes.push("Heat practice: if it is safe where you are, run this in the warmer part of the day. Slow down, take a drink with you, and stop if you feel dizzy, sick or chilled.");
    }
    if (jetLagged(r) && d >= 1 && d <= Math.min(7, adjustDays(r.shift!)) && w.workout_type === "easy") notes.push("If you have already travelled, run in daylight at your destination and keep it very easy.");
    if (w === rehearsal) {
      return { ...w, title: "Long run: race rehearsal", coaching_notes: [`Practise race morning today. ${r.startKnown ? `Start at about ${r.startTime}, like your race. ` : "Start at the same time as your race. "}Eat your race breakfast, wear your race shoes and kit, and take your race fuel on schedule.`, ...notes, w.coaching_notes].join(" ") };
    }
    return notes.length ? { ...w, coaching_notes: [...notes, w.coaching_notes].join(" ") } : w;
  });

  const sessions = out.some((w) => w.workout_type === "hills" && w.phase === "specific");
  if (used.hills) focus.push(`${sessions ? "Hill sessions stay in your marathon-specific weeks, and long runs" : "Later long runs"} use hilly routes, because your race is ${TERRAIN_WORD[r.terrain!]}.`);
  if (used.flat) focus.push("Later long runs use flat routes, because a flat race asks for the same rhythm for hours.");
  if (used.down) focus.push("Some long runs include gentle descents, because the finish is much lower than the start.");
  if (used.heat) focus.push(`Easy runs in the last two weeks practise for heat, because your race is usually ${r.weather!.heat}.`);
  if (used.high) focus.push(`Marathon-pace runs teach effort as well as pace, because the race is at ${r.altitude} m.`);
  if (rehearsal) focus.push("One long run is a full rehearsal of race morning.");
  if (hasHills(r) && careful) focus.push("Your race has hills, but hill work is left out while you manage an injury.");
  return { workouts: out, focus };
}
function raceSession(w: PlannedWorkout, r: RaceConditions): PlannedWorkout {
  const main = [w.main_set], tips: string[] = [];
  if (hasHills(r)) main.push("Keep the effort even on hills: slower up, relaxed down.");
  if (isHot(r)) { main.push("If the day is warm, start slower than planned and judge it again at halfway."); tips.push("Use shade and water at every chance, and stop if you feel dizzy, confused or chilled."); }
  if (high(r)) main.push("Go by effort from the start, because your usual pace will feel harder at altitude.");
  if (r.weather?.heat === "cold") tips.push("Keep an old warm layer on until the start.");
  return { ...w, main_set: main.join(" "), coaching_notes: [...tips, w.coaching_notes].join(" ") };
}

export interface RaceFact { key: "course" | "weather" | "altitude" | "clock"; label: string; value: string; detail: string }
const HEAT_TEXT: Record<Heat, string> = {
  cold: "Cold. Plan gloves, a hat and an old layer for the start.", cool: "Cool, which suits marathon running.", mild: "Mild. Good running weather for most people.",
  warm: "Warm for a marathon. Plan a slower start and more to drink than usual.", hot: "Hot for a marathon. Finishing well matters more than a time here.",
};
/** The race at a glance. A fact we do not have says so, and says how to add it. */
export function raceFacts(r: RaceConditions, units: Units, month: string): RaceFact[] {
  const out: RaceFact[] = [], h = (m: number) => formatHeight(m, units), t = (c: number) => formatTemperature(c, units);
  if (r.terrain) {
    const net = r.net != null && Math.abs(r.net) >= 20 ? ` The finish is ${h(Math.abs(r.net))} ${r.net < 0 ? "lower" : "higher"} than the start.` : "";
    out.push({ key: "course", label: "Course", value: r.terrain[0].toUpperCase() + r.terrain.slice(1), detail: r.climb != null ? `About ${h(r.climb)} of climbing.${net}` : "Add the course file below for splits that follow the hills." });
  } else out.push({ key: "course", label: "Course", value: "Not set", detail: "Tell us how hilly it is, and your plan will prepare you for it." });
  if (r.weather) out.push({ key: "weather", label: `Typical ${month} weather`, value: t(r.weather.start), detail: `At the start, ${Math.round(r.weather.later) === Math.round(r.weather.start) ? "and much the same" : `then about ${t(r.weather.later)}`} later on. ${HEAT_TEXT[r.weather.heat]}${r.weather.wet ? " Rain is common." : ""}${r.weather.windy ? " Often windy." : ""}` });
  else out.push({ key: "weather", label: "Weather", value: "Not known", detail: "Choose the race's town from the list to see its usual weather." });
  if (r.altitude != null) out.push({ key: "altitude", label: "Altitude", value: h(r.altitude), detail: high(r) ? "High enough to slow you down if you live near sea level." : "Too low to affect your running." });
  if (r.shift != null) out.push({ key: "clock", label: "Time difference", value: r.shift === 0 ? "None" : `${r.shift > 0 ? "+" : "−"}${hours(r.shift)}`, detail: r.shift === 0 ? "The race is on the same clock as you." : `A ${r.startTime} start is ${homeClock(r.startTime, r.shift)} on your clock.${r.startKnown ? "" : " We assumed the start time."}` });
  return out;
}

export interface RaceStep { date: string; title: string; text: string }
/** What to do and when, counted back from race day. Only includes what this race needs. */
export function raceCountdown(r: RaceConditions, raceDate: string, units: Units): RaceStep[] {
  const steps: RaceStep[] = [], on = (days: number, title: string, text: string) => steps.push({ date: addDays(raceDate, -days), title, text });
  const abroad = r.shift != null && r.shift !== 0, lag = jetLagged(r) ? adjustDays(r.shift!) : 0;
  on(84, "Check what the race and the country ask for", `Read the entry rules on the official website. Some races want a health certificate from a doctor.${abroad ? " Check your passport, visa and travel insurance too." : " If you are crossing a border, check your passport and insurance too."}`);
  if (hasHills(r)) on(70, "Start practising hills", "Use a hilly route for some easy and long runs. Judge climbs by effort, never by pace.");
  if (r.downhill) on(56, "Get your legs used to descents", "Add short, gentle downhill stretches to easy runs. Start with a few minutes, because downhill running makes legs sore.");
  if (high(r) && r.altitude! >= RACE.altitudeArrivalFrom) on(56, "Decide when to arrive", `The race is at ${formatHeight(r.altitude!, units)}. About 14 days there gives most of the benefit, and a week still helps. If you can only arrive just before, plan a slower time.`);
  on(35, "Rehearse race morning", "Use a long run to test your breakfast, kit, fuel and start time together. Change nothing after this that worked.");
  if (isHot(r)) on(14, "Begin getting used to heat", "One to two weeks of easy running in warm conditions helps. Aim for up to an hour, slow down, and drink. Skip this if you are unwell or have a condition that heat affects, and ask a doctor if unsure.");
  if (lag) on(lag + 1, `Arrive by now if you can`, `The clocks are ${hours(r.shift!)} ${r.shift! > 0 ? "ahead" : "behind"}. Going ${r.shift! > 0 ? "east, allow about a day for each hour" : "west, allow about half a day for each hour"}. Start sleeping and eating on local time straight away, and get outside in daylight.`);
  on(7, "Look at the real forecast", `Compare it with the usual weather above.${isHot(r) ? " If it is as warm as usual or warmer, choose a slower plan now, not on the start line." : " If it is much warmer, plan to start slower."}`);
  on(2, "Collect your number and look at the course", `${hasHills(r) ? "See where the main climbs are, so none of them surprises you. " : "Find the start area and the way back from the finish. "}Then stay off your feet.`);
  on(0, r.startKnown ? `Race day, ${r.startTime} local time` : "Race day", `${r.shift ? `Your body may still feel like ${homeClock(r.startTime, r.shift)}, so eat breakfast by local time. ` : ""}${isHot(r) ? "Start slower than feels right, and drink early. " : r.weather?.heat === "cold" ? "Stay in warm layers until the last minute. " : ""}Trust the training.`);
  return steps.sort((a, b) => a.date.localeCompare(b.date));
}
