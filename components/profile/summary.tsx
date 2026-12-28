import { Tag } from "@/components/ui/surface";
import type { RunnerData } from "@/lib/services/profile";
import { HOW_LABEL, METRIC_LABEL, type MetricType } from "@/lib/metrics";
import { DAY_NAMES } from "@/lib/training/dates";
import { RACE_LABEL } from "@/lib/training/paces";
import { cmToIn, distanceUnit, formatClock, formatDistance, formatPace, kgToLb, type Units } from "@/lib/units";
import type { StepName } from "@/lib/validation/profile";
import { formatDate } from "@/lib/format";

export function metricText(type: MetricType, v: number | null | undefined, u: Units) {
  if (v == null) return null;
  switch (type) {
    case "weight": return u === "metric" ? `${v} kg` : `${Math.round(kgToLb(v))} lb`;
    case "height": return u === "metric" ? `${v} cm` : `${Math.round(cmToIn(v))} in`;
    case "weekly_distance": case "longest_run": return formatDistance(v, u);
    case "typical_pace": case "lactate_threshold_pace": return formatPace(v, u);
    case "body_fat": return `${v}%`;
    case "resting_hr": case "max_hr": case "lactate_threshold_hr": return `${v} bpm`;
    case "hrv": return `${v} ms`;
    case "cadence": return `${v} steps/min`;
    case "sleep_duration": return `${v} hours`;
    case "sleep_quality": case "training_fatigue": return `${v} out of 5`;
    default: return String(v);
  }
}
const EXPERIENCE = { beginner: "New to running", novice: "Regular runner", intermediate: "Experienced", advanced: "Advanced" };
const LIMIT = { none: "None", managing: "Managing something", limiting: "Affects running" };
const GOAL = { finish: "Finish comfortably", improve: "Improve on last time", target_time: "Hit a target time", personal_best: "Run a personal best" };
export type Line = { label: string; value: string | null; how?: string };

/** Every saved answer as readable text, grouped by section. */
export function summarise(d: RunnerData, u: Units): Record<StepName, Line[]> {
  const metric = (t: MetricType): Line => ({ label: METRIC_LABEL[t], value: metricText(t, d.latest[t]?.numeric_value, u), how: d.latest[t] ? HOW_LABEL[d.latest[t]!.measurement_type] : undefined });
  const b = d.background, a = d.availability, g = d.goal;
  return {
    personal: [
      { label: "Name", value: d.profile.first_name }, { label: "Date of birth", value: d.profile.date_of_birth && formatDate(d.profile.date_of_birth, "long") },
      { label: "Health information", value: d.healthConsent ? "Used for personalisation" : "Not shared" },
      ...(d.healthConsent ? [metric("height"), metric("weight"), metric("body_fat"), { label: "Sex, for physiology", value: d.profile.sex_information && d.profile.sex_information[0].toUpperCase() + d.profile.sex_information.slice(1) }, { label: "Gender identity", value: d.profile.gender_information }] : []),
    ],
    background: [
      { label: "Experience", value: b?.experience_level ? EXPERIENCE[b.experience_level as "novice"] : null }, { label: "Years running", value: b?.years_running?.toString() ?? null },
      { label: "Marathons finished", value: b?.marathons_completed?.toString() ?? null }, { label: "Runs per week", value: b?.runs_per_week?.toString() ?? null },
      metric("weekly_distance"), metric("longest_run"), metric("typical_pace"),
      ...d.races.slice(0, 6).map((r): Line => ({ label: RACE_LABEL[r.distance_type as "5k"].replace(/^h/, "H").replace(/^m/, "M"), value: `${formatClock(r.finish_seconds)}, ${formatDate(r.race_date, "medium")}` })),
    ],
    metrics: d.healthConsent ? (["resting_hr", "max_hr", "lactate_threshold_hr", "lactate_threshold_pace", "vo2max", "hrv", "cadence"] as const).map(metric) : [],
    recovery: d.healthConsent ? [metric("sleep_duration"), metric("sleep_quality"), metric("training_fatigue"), { label: "Current limitation", value: b?.current_limitation ? LIMIT[b.current_limitation as "none"] : null }, { label: "Past injuries", value: b?.injury_history ?? null }] : [],
    availability: [
      { label: "Training days", value: a && a.available_days.map((x) => DAY_NAMES[x].slice(0, 3)).join(", ") }, { label: "Long run", value: a && DAY_NAMES[a.long_run_day] },
      { label: "Normal session", value: a && `Up to ${a.session_minutes} min` }, { label: "Longest session", value: a && `Up to ${a.long_run_minutes} min` },
      { label: "Strength", value: a && { none: "Bodyweight", home: "Some at home", gym: "Gym" }[a.strength_access as "none"] }, { label: "Constraints", value: a?.schedule_constraints ?? null },
    ],
    goal: [
      { label: "Marathon", value: g?.race_name ?? null }, { label: "Date", value: g && formatDate(g.race_date, "long") }, { label: "Location", value: g?.race_location ?? null },
      { label: "Objective", value: g ? GOAL[g.goal_type as "finish"] : null }, { label: "Target time", value: g?.target_finish_seconds ? formatClock(g.target_finish_seconds) : null },
      { label: "Programme", value: g && (g.programme_duration === 52 ? "12-month pathway" : g.programme_duration === 26 ? "6 months" : `${g.programme_duration} weeks`) },
    ],
  };
}
export function SummaryList({ lines }: { lines: Line[] }) {
  return (
    <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
      {lines.map((l) => (
        <div key={l.label + l.value} className="flex items-baseline justify-between gap-4 sm:block">
          <dt className="text-sm text-soft">{l.label}</dt>
          <dd className="text-right text-[15px] font-medium wrap-anywhere sm:text-left">{l.value ? <>{l.value}{l.how && <Tag className="ml-2">{l.how}</Tag>}</> : <span className="font-normal text-soft">Not provided</span>}</dd>
        </div>
      ))}
    </dl>
  );
}
export const unitName = distanceUnit;
