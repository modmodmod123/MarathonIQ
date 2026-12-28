/** Domain types for the training engine. Canonical units: km, seconds, seconds per km. Day 0 is Monday. */

export type ExperienceLevel = "beginner" | "novice" | "intermediate" | "advanced";
export type IntensityPreference = "conservative" | "balanced" | "ambitious";
export type GoalType = "finish" | "improve" | "target_time" | "personal_best";
export type RaceDistance = "5k" | "10k" | "half" | "marathon";
export type Phase = "base" | "aerobic" | "specific" | "peak" | "taper" | "race";
export type Intensity = "rest" | "easy" | "moderate" | "hard";
export type CompletionStatus = "planned" | "completed" | "partial" | "skipped";
export type PainReport = "none" | "niggle" | "altered_stride" | "urgent";
export type MeasurementType = "measured" | "estimated" | "self_reported";
export type DataSourceName = "manual" | "file_import" | "garmin" | "apple_health" | "strava" | "whoop" | "polar" | "derived";
export type Confidence = "low" | "medium" | "high";

export const WORKOUT_TYPES = [
  "easy", "recovery", "long", "marathon_pace", "tempo", "threshold", "intervals", "hills",
  "progression", "rest", "strength", "mobility", "cross_training", "race",
] as const;
export type WorkoutType = (typeof WORKOUT_TYPES)[number];

export const RUN_TYPES: ReadonlySet<WorkoutType> = new Set([
  "easy", "recovery", "long", "marathon_pace", "tempo", "threshold", "intervals", "hills", "progression", "race",
]);
export const QUALITY_TYPES: ReadonlySet<WorkoutType> = new Set([
  "marathon_pace", "tempo", "threshold", "intervals", "hills", "progression",
]);

export interface RacePerformance { distance: RaceDistance; seconds: number; date: string }

export type Terrain = "flat" | "rolling" | "hilly";
export type Heat = "cold" | "cool" | "mild" | "warm" | "hot";
/** What is known about the race itself. Anything unknown is null, and is never guessed. */
export interface RaceConditions {
  place: string | null;
  terrain: Terrain | null;
  /** Total climb and overall change in height, in metres. Only from a course file. */
  climb: number | null;
  net: number | null;
  /** The finish is well below the start. */
  downhill: boolean;
  /** Averages for the month, not a forecast. `stress` estimates wet-bulb globe temperature at its highest during the race. */
  weather: { start: number; later: number; stress: number; heat: Heat; wet: boolean; windy: boolean } | null;
  altitude: number | null;
  /** Hours the race's clock is ahead of the runner's own. Negative means behind. */
  shift: number | null;
  /** Local start, HH:MM. `startKnown` is false when 09:00 is only our assumption. */
  startTime: string;
  startKnown: boolean;
}

/** Everything the engine may use. Unknown values are null, never guessed. */
export interface RunnerInput {
  today: string;
  age: number | null;
  experience: ExperienceLevel;
  runsPerWeek: number | null;
  weeklyKm: number | null;
  longestKm: number | null;
  typicalPace: number | null;
  races: RacePerformance[];
  marathonsCompleted: number;
  availableDays: number[];
  longRunDay: number;
  sessionMinutes: number;
  longRunMinutes: number;
  strengthAccess: "none" | "home" | "gym";
  treadmillOnly: boolean;
  limitation: "none" | "managing" | "limiting";
  hasInjuryHistory: boolean;
  fatigue: number | null;
  sleepHours: number | null;
  restingHr: number | null;
  maxHr: { value: number; type: MeasurementType } | null;
  thresholdHr: { value: number; type: MeasurementType } | null;
  /** Mean weekly km actually logged over the last 4 weeks, when there is enough history. */
  recentLoggedWeeklyKm: number | null;
  recentLoggedLongestKm: number | null;
  goal: {
    type: GoalType;
    raceName: string;
    raceDate: string;
    targetSeconds: number | null;
    programmeWeeks: number;
    intensity: IntensityPreference;
    race?: RaceConditions | null;
  };
}

export interface PaceRange { min: number; max: number }
export type PaceZone = "recovery" | "easy" | "marathon" | "tempo" | "threshold" | "interval";
export interface PaceSet {
  basis: "race" | "typical_pace" | "none";
  /** Human-readable description of the evidence used. */
  evidence: string;
  zones: Partial<Record<PaceZone, PaceRange>>;
  /** Only for estimating session length. Never shown as a target. */
  planningEasyPace: number;
}

export interface PlannedWorkout {
  id?: string;
  scheduled_date: string;
  week_number: number;
  phase: Phase;
  workout_type: WorkoutType;
  title: string;
  description: string;
  coaching_notes: string;
  target_distance: number | null;
  target_duration_seconds: number | null;
  target_pace_min: number | null;
  target_pace_max: number | null;
  pace_estimated: boolean;
  effort_min: number | null;
  effort_max: number | null;
  hr_min: number | null;
  hr_max: number | null;
  intensity: Intensity;
  warmup: string;
  main_set: string;
  recovery_intervals: string | null;
  cooldown: string;
}

export interface Assessment {
  summary: string;
  runsPerWeek: number;
  startingWeeklyKm: number;
  peakWeeklyKm: number;
  longestRunKm: number;
  weeks: number;
  qualityPerWeek: number;
  paces: PaceSet;
  assumptions: string[];
  warnings: string[];
  recommendedWeeks: number;
  phases: { phase: Phase; weeks: number }[];
  prediction: MarathonPrediction | null;
  /** What was changed in the plan because of this particular race. Missing on plans made before this existed. */
  raceFocus?: string[];
}

export interface GeneratedPlan {
  plan_name: string;
  start_date: string;
  end_date: string;
  assessment: Assessment;
  workouts: PlannedWorkout[];
}

export interface MarathonPrediction {
  seconds: number;
  low: number;
  high: number;
  paceMin: number;
  paceMax: number;
  confidence: Confidence;
  factors: string[];
  basedOn: RacePerformance;
}

/** A plan could not be built. `code` lets the interface link to the right profile section. */
export class PlanError extends Error {
  constructor(public code: "goal" | "availability" | "background" | "health" | "invalid", message: string) {
    super(message);
    this.name = "PlanError";
  }
}
