import { z } from "zod";
import { addDays, ageOn, diffDays } from "@/lib/training/dates";
import { isPlausibleRace } from "@/lib/training/paces";
import type { RaceDistance } from "@/lib/training/types";
import type { Units } from "@/lib/units";
import * as f from "./fields";

export const RACES = ["5k", "10k", "half", "marathon"] as const satisfies readonly RaceDistance[];
export const FITNESS_METRICS = ["resting_hr", "max_hr", "hrv", "vo2max", "lactate_threshold_hr", "lactate_threshold_pace", "cadence"] as const;
export type FitnessMetric = (typeof FITNESS_METRICS)[number];
export const SOURCES = ["measured", "estimated", "self_reported"] as const;
export const RECOVERY_OPTIONS = ["Full rest days", "Easy walking", "Gentle cycling or swimming", "Stretching or yoga", "Massage or foam rolling"] as const;

/** `raceDate` is the date already saved, which stays valid as race day gets closer. */
export interface Ctx { units: Units; today: string; raceDate?: string | null }

/** One schema per onboarding step, shared by the browser form, the profile editor and the server. */
export const stepSchemas = {
  personal: ({ units, today }: Ctx) => z.object({
    first_name: z.string().trim().min(1, "Enter your first name.").max(60, "Keep this under 60 characters."),
    date_of_birth: f.date("Enter your date of birth.").refine((d) => ageOn(d, today) >= 18, "Marathon IQ is for runners aged 18 or over.").refine((d) => ageOn(d, today) <= 100, "Check the year of birth."),
    height: f.height(units), weight: f.weight(units),
    body_fat: f.num("body fat", 3, 60, "%"),
    sex_information: f.optionalOneOf(["female", "male", "intersex"]),
    gender_information: f.optionalText(60),
    health_consent: z.boolean(),
  }),
  background: ({ units, today }: Ctx) => z.object({
    experience_level: f.oneOf(["beginner", "novice", "intermediate", "advanced"], "Choose the description closest to you."),
    years_running: f.num("years running", 0, 80, "years"),
    marathons_completed: f.num("marathons completed", 0, 1000, "", undefined, true),
    runs_per_week: f.num("runs per week", 0, 14, "", undefined, true),
    weekly_distance: f.distance("weekly distance", 0, 250, units),
    longest_run: f.distance("longest run", 0, 100, units),
    typical_pace: f.pace("your typical pace", units),
    races: z.object(Object.fromEntries(RACES.map((r) => [r, z.object({
      time: f.clock("the finish time", 600, 43200, r === "5k" || r === "10k" ? "52:30" : "1:58:30"),
      date: f.optionalDate,
    }).superRefine((v, ctx) => {
      if (v.time == null && v.date) ctx.addIssue({ code: "custom", path: ["time"], message: "Add the finish time, or clear the date." });
      if (v.time != null && !v.date) ctx.addIssue({ code: "custom", path: ["date"], message: "Add the race date, even if approximate." });
      if (v.date && v.date > today) ctx.addIssue({ code: "custom", path: ["date"], message: "This date is in the future." });
      if (v.time != null && !isPlausibleRace(r, v.time)) ctx.addIssue({ code: "custom", path: ["time"], message: "That time does not look right for this distance." });
    })])) as unknown as Record<RaceDistance, z.ZodType<{ time: number | null; date: string | null }, { time: string; date: string }>>),
  }),
  metrics: ({ units, today }: Ctx) => {
    const m = (value: z.ZodType<number | null, string>) => z.object({ value, how: z.enum(SOURCES), date: f.optionalDate.refine((d) => !d || d <= today, "This date is in the future.") });
    return z.object({
      resting_hr: m(f.num("resting heart rate", 28, 110, "bpm", undefined, true)), max_hr: m(f.num("maximum heart rate", 120, 230, "bpm", undefined, true)),
      hrv: m(f.num("HRV", 5, 250, "ms")), vo2max: m(f.num("VO2 max", 15, 90)), lactate_threshold_hr: m(f.num("threshold heart rate", 90, 215, "bpm", undefined, true)),
      lactate_threshold_pace: m(f.pace("threshold pace", units)), cadence: m(f.num("cadence", 120, 220, "steps/min", undefined, true)),
    }).superRefine((v, ctx) => {
      const max = v.max_hr.value;
      if (max && v.resting_hr.value && v.resting_hr.value > max - 40) ctx.addIssue({ code: "custom", path: ["resting_hr", "value"], message: "Resting heart rate should be well below your maximum." });
      if (max && v.lactate_threshold_hr.value && v.lactate_threshold_hr.value >= max) ctx.addIssue({ code: "custom", path: ["lactate_threshold_hr", "value"], message: "Threshold heart rate should be below your maximum." });
    });
  },
  recovery: () => z.object({
    sleep_duration: f.num("sleep", 2, 14, "hours"),
    sleep_quality: z.number().int().min(1).max(5).nullable(), training_fatigue: z.number().int().min(1).max(5).nullable(),
    current_limitation: f.oneOf(["none", "managing", "limiting"], "Choose the option that fits today."),
    limitation_notes: f.optionalText(1000), injury_history: f.optionalText(1000),
    recovery_preferences: z.array(z.enum(RECOVERY_OPTIONS)).max(RECOVERY_OPTIONS.length),
  }),
  availability: () => z.object({
    available_days: z.array(z.number().int().min(0).max(6)).min(3, "Choose at least 3 days. Marathon training is not sensible on fewer.").max(7).transform((d) => [...new Set(d)].sort()),
    long_run_day: z.number({ error: "Choose your long-run day." }).int().min(0).max(6),
    session_minutes: f.required(f.num("weekday session time", 20, 240, "minutes", undefined, true), "Enter the time you usually have."),
    long_run_minutes: f.required(f.num("long-run time", 45, 360, "minutes", undefined, true), "Enter the longest session you can fit in."),
    schedule_constraints: f.optionalText(500),
    strength_access: f.oneOf(["none", "home", "gym"]), environment: f.oneOf(["outdoor", "treadmill", "both"]),
  }).refine((v) => v.available_days.includes(v.long_run_day), { path: ["long_run_day"], message: "Your long-run day must be one of your available days." }),
  goal: ({ today, raceDate }: Ctx) => z.object({
    race_name: z.string().trim().min(1, "Enter the name of your marathon.").max(120, "Keep this under 120 characters."),
    race_location: f.optionalText(120),
    race_date: f.date("Choose your race date.").refine((d) => diffDays(today, d) >= 56 || d === raceDate, `Choose a race at least 8 weeks away, on or after ${addDays(today, 56)}.`).refine((d) => diffDays(today, d) <= 730, "Choose a race within the next two years."),
    first_marathon: z.boolean(),
    goal_type: f.oneOf(["finish", "improve", "target_time", "personal_best"], "Choose your main objective."),
    target_time: f.clock("your target time", 7200, 32400, "3:45:00"),
    programme_duration: z.union([12, 16, 20, 24, 26, 52].map((n) => z.literal(n)), { error: "Choose a programme length." }),
    intensity_preference: f.oneOf(["conservative", "balanced", "ambitious"]),
  }).refine((v) => v.goal_type !== "target_time" || v.target_time != null, { path: ["target_time"], message: "Enter the time you are aiming for." }),
} as const;

export type StepName = keyof typeof stepSchemas;
export type StepInput<S extends StepName> = z.input<ReturnType<(typeof stepSchemas)[S]>>;
export type StepOutput<S extends StepName> = z.output<ReturnType<(typeof stepSchemas)[S]>>;

export const STEPS = [
  { n: 2, name: "personal", title: "About you", intro: "The basics that give your training context." },
  { n: 3, name: "background", title: "Your running", intro: "This has the biggest influence on your plan. Leave anything blank that you don't know." },
  { n: 4, name: "metrics", title: "Fitness metrics", intro: "Optional. These refine heart-rate guidance. Nothing here is guessed for you." },
  { n: 5, name: "recovery", title: "Recovery and health", intro: "This helps the plan start at a load you can absorb." },
  { n: 6, name: "availability", title: "Your week", intro: "The plan only uses days and time you actually have." },
  { n: 7, name: "goal", title: "Your marathon", intro: "One race. Everything works back from this date." },
] as const satisfies readonly { n: number; name: StepName; title: string; intro: string }[];
export const LAST_STEP = 10;
