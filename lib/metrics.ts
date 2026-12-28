import type { Units } from "@/lib/units";
import { distanceUnit } from "@/lib/units";

export type MetricType =
  | "weight" | "height" | "body_fat" | "resting_hr" | "max_hr" | "hrv" | "vo2max" | "lactate_threshold_hr" | "lactate_threshold_pace"
  | "typical_pace" | "cadence" | "weekly_distance" | "longest_run" | "sleep_duration" | "sleep_quality" | "training_fatigue";
/** Units as stored. */
export const METRIC_UNIT: Record<MetricType, string> = {
  weight: "kg", height: "cm", body_fat: "%", resting_hr: "bpm", max_hr: "bpm", hrv: "ms", vo2max: "ml/kg/min", lactate_threshold_hr: "bpm",
  lactate_threshold_pace: "s/km", typical_pace: "s/km", cadence: "spm", weekly_distance: "km", longest_run: "km", sleep_duration: "h", sleep_quality: "1-5", training_fatigue: "1-5",
};
export const METRIC_LABEL: Record<MetricType, string> = {
  weight: "Weight", height: "Height", body_fat: "Body fat", resting_hr: "Resting heart rate", max_hr: "Maximum heart rate", hrv: "Heart rate variability", vo2max: "VO2 max",
  lactate_threshold_hr: "Threshold heart rate", lactate_threshold_pace: "Threshold pace", typical_pace: "Typical pace", cadence: "Cadence", weekly_distance: "Weekly distance",
  longest_run: "Longest recent run", sleep_duration: "Sleep duration", sleep_quality: "Sleep quality", training_fatigue: "Training fatigue",
};
export const HOW_LABEL = { measured: "Measured", estimated: "Estimated", self_reported: "Self-reported" } as const;
export const SOURCE_LABEL = { manual: "Entered by you", file_import: "Imported file", garmin: "Garmin", apple_health: "Apple Health", strava: "Strava", whoop: "WHOOP", polar: "Polar", derived: "Calculated" } as const;

/** Garmin asks for its device model next to its data, so it is named whenever we know it. */
export const sourceName = (source: keyof typeof SOURCE_LABEL, device?: string | null) => (source === "garmin" && device ? (/^garmin/i.test(device) ? device : `Garmin ${device}`) : SOURCE_LABEL[source]);

/** The 20 personalisation metrics, and how much each one shapes the plan. */
export const TWENTY = [
  { name: "Recent race performance", role: "major", use: "Sets your training paces" },
  { name: "Weekly mileage", role: "major", use: "Sets your starting volume" },
  { name: "Longest recent run", role: "major", use: "Sets your first long run" },
  { name: "Lifestyle, availability and goals", role: "major", use: "Shapes every week" },
  { name: "Recovery and injury context", role: "major", use: "Limits early intensity" },
  { name: "Training load", role: "major", use: "Drives weekly adjustments" },
  { name: "Sleep", role: "major", use: "Feeds your readiness" },
  { name: "Typical running pace", role: "support", use: "Easy pace when there is no race" },
  { name: "Resting heart rate", role: "support", use: "Heart-rate ranges" },
  { name: "Maximum heart rate", role: "support", use: "Heart-rate ranges, if measured" },
  { name: "Lactate threshold", role: "support", use: "Heart-rate ranges, if tested" },
  { name: "VO2 max", role: "support", use: "Tracked alongside results" },
  { name: "Heart rate variability", role: "support", use: "Tracked alongside recovery" },
  { name: "Running cadence", role: "support", use: "Tracked over time" },
  { name: "Age", role: "context", use: "Recovery-week frequency" },
  { name: "Sex-related physiology", role: "context", use: "Optional context" },
  { name: "Weight", role: "context", use: "Never sets intensity" },
  { name: "Height", role: "context", use: "Never sets intensity" },
  { name: "Body composition", role: "context", use: "Optional, never sets intensity" },
  { name: "Gender identity", role: "context", use: "Optional, never used in calculations" },
] as const;
export const distanceSuffix = (u: Units) => distanceUnit(u);
