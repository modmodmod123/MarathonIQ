import type { Metadata } from "next";
import Link from "next/link";
import { ProfileSection } from "@/components/profile/editor";
import { metricText, summarise } from "@/components/profile/summary";
import { Card, PageHeader, Tag } from "@/components/ui/surface";
import { SourceCredit } from "@/components/app/source-credit";
import { requireOnboarded } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { HOW_LABEL, SOURCE_LABEL, TWENTY, type MetricType } from "@/lib/metrics";
import { loadRunnerData, toForm } from "@/lib/services/profile";
import { loadActivities } from "@/lib/services/training";
import { addDays, ageOn, DAY_NAMES } from "@/lib/training/dates";
import { RACE_LABEL } from "@/lib/training/paces";
import { sessionLoad } from "@/lib/training/stats";
import { formatClock } from "@/lib/units";

export const metadata: Metadata = { title: "Fitness data" };
interface Cell { value: string; how?: string; source?: string; date?: string }
const ROLE = { major: ["Shapes your plan most", "These have the biggest influence. Keep them up to date."], support: ["Refines your plan", "Useful when you have them. Nothing is guessed when you do not."], context: ["Background", "Context only. These never set how hard you train."] } as const;

export default async function Page() {
  const runner = await requireOnboarded(), { units, today } = runner, [data, recent] = await Promise.all([loadRunnerData(runner), loadActivities(runner, addDays(today, -27))]);
  const { latest, profile, races, background: b, availability: a } = data;
  const metric = (...types: MetricType[]): Cell | null => { const found = types.filter((t) => latest[t]); if (!found.length) return null; const m = latest[found[0]]!; return { value: found.map((t) => metricText(t, latest[t]!.numeric_value, units)).join(", "), how: HOW_LABEL[m.measurement_type], source: SOURCE_LABEL[m.source], date: m.recorded_at }; };
  const self = (value: string | null | undefined): Cell | null => (value ? { value, how: "Self-reported", source: "Entered by you" } : null);
  const loads = recent.map(sessionLoad).filter((x) => x != null), race = races[0];
  const cells: Record<(typeof TWENTY)[number]["name"], Cell | null> = {
    "Recent race performance": race ? { value: `${RACE_LABEL[race.distance_type as "5k"]} in ${formatClock(race.finish_seconds)}`, how: "Self-reported", source: "Entered by you", date: race.race_date } : null,
    "Weekly mileage": metric("weekly_distance"), "Longest recent run": metric("longest_run"),
    "Lifestyle, availability and goals": a && data.goal ? self(`${a.available_days.map((x) => DAY_NAMES[x].slice(0, 3)).join(", ")}. ${data.goal.race_name}`) : null,
    "Recovery and injury context": data.healthConsent ? self([b?.current_limitation && b.current_limitation !== "none" ? "Current limitation noted" : b?.current_limitation ? "No current limitation" : null, b?.injury_history ? "past injuries noted" : null].filter(Boolean).join(", ")) : null,
    "Training load": loads.length ? { value: `${loads.reduce((x, y) => x + y, 0)} points in 4 weeks`, how: "Estimated", source: "Calculated", date: today } : null,
    Sleep: metric("sleep_duration", "sleep_quality"), "Typical running pace": metric("typical_pace"), "Resting heart rate": metric("resting_hr"), "Maximum heart rate": metric("max_hr"), "Lactate threshold": metric("lactate_threshold_hr", "lactate_threshold_pace"),
    "VO2 max": metric("vo2max"), "Heart rate variability": metric("hrv"), "Running cadence": metric("cadence"), Age: profile.date_of_birth ? { value: `${ageOn(profile.date_of_birth, today)}`, how: "From date of birth", source: "Entered by you" } : null,
    "Sex-related physiology": self(profile.sex_information && profile.sex_information[0].toUpperCase() + profile.sex_information.slice(1)), Weight: metric("weight"), Height: metric("height"), "Body composition": metric("body_fat"), "Gender identity": self(profile.gender_information),
  };
  const known = Object.values(cells).filter(Boolean).length, forms = toForm(data, units), lines = summarise(data, units);
  return (
    <div className="space-y-6">
      <PageHeader title="Fitness data" description={`${known} of 20 metrics filled in. Each one shows where it came from. You do not need all of them, and missing values are never made up.`} /><SourceCredit className="-mt-3 mb-6" />
      {(["major", "support", "context"] as const).map((role) => (
        <Card key={role}><h2 className="text-lg font-semibold">{ROLE[role][0]}</h2><p className="mt-0.5 text-sm text-soft">{ROLE[role][1]}</p>
          <ul className="mt-4 divide-y">{TWENTY.filter((m) => m.role === role).map((m) => { const c = cells[m.name]; return (
            <li key={m.name} className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[1.1fr_1fr_1fr]"><div><p className="font-medium">{m.name}</p><p className="text-sm text-soft">{m.use}</p></div>
              <p className="num font-semibold">{c ? c.value : <span className="font-normal text-soft">Not provided</span>}</p>
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-soft sm:justify-end">{c?.how && <Tag>{c.how}</Tag>}{c?.source}{c?.date && <>, {formatDate(c.date, "medium")}</>}</p></li>); })}</ul></Card>
      ))}
      <ProfileSection step="metrics" title="Measurements" intro="Add the ones you know, and say how each was obtained." defaults={forms.metrics} lines={lines.metrics} units={units} today={today} healthConsent={data.healthConsent} />
      <p className="text-[15px] text-soft">Mileage and races are edited in <Link className="text-ink underline underline-offset-4" href="/app/profile">Profile and goal</Link>. Devices are under <Link className="text-ink underline underline-offset-4" href="/app/settings?tab=integrations">Settings</Link>.</p>
    </div>
  );
}
