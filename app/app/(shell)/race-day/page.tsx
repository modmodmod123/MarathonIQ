import { Flag, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { RaceDayForm, type CheckItem } from "@/components/race/race-form";
import { CourseCard } from "@/components/race/course";
import { Countdown, RaceGlance } from "@/components/race/guide";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Metric, Notice, PageHeader } from "@/components/ui/surface";
import { requireOnboarded } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { knownRace } from "@/lib/race/catalogue";
import { loadRunnerData, must } from "@/lib/services/profile";
import { courseOf, raceConditions } from "@/lib/services/race";
import { loadActivities } from "@/lib/services/training";
import { addDays, diffDays } from "@/lib/training/dates";
import type { PacingStrategy } from "@/lib/training/pacing";
import { predictMarathon } from "@/lib/training/paces";
import { recentBase } from "@/lib/training/stats";
import type { RaceDistance } from "@/lib/training/types";
import { formatClock, formatPaceRange } from "@/lib/units";
import { show } from "@/lib/validation/fields";

export const metadata: Metadata = { title: "Race day" };
const items = (xs: string[]): CheckItem[] => xs.map((label, n) => ({ id: `d${n}`, label, done: false }));
const KIT = items(["Race number and safety pins or belt", "Timing chip", "Shoes you have done long runs in", "Socks and race clothes, already worn in training", "Watch, charged", "Fuel you have practised with", "Anti-chafe balm", "Old layer to discard at the start", "Warm clothes for afterwards"]);
const PREP = items(["Read the official race instructions", "Plan the journey and arrive early", "Check start wave and bag-drop closing time", "Check the weather and adjust your pace", "Plan dinner and breakfast you know", "Write contact details on your number", "Set two alarms"]);

export default async function Page() {
  const runner = await requireOnboarded(), { db, units, today, limits } = runner, data = await loadRunnerData(runner), { goal } = data;
  if (!goal || goal.race_date < today) return <><PageHeader title="Race day" /><EmptyState icon={Flag} title={goal ? "Your race is done" : "No marathon set"} action={<Button asChild><Link href="/app/profile?tab=goal">Set your next marathon</Link></Button>}>{goal ? `${goal.race_name} was on ${formatDate(goal.race_date, "long")}. Add your time under Progress, then choose your next one when you are ready.` : "Choose a marathon to start planning race day."}</EmptyState></>;
  const base = recentBase(await loadActivities(runner, addDays(today, -35)), today);
  const p = predictMarathon({ today, races: data.races.map((r) => ({ distance: r.distance_type as RaceDistance, seconds: r.finish_seconds, date: r.race_date })), weeklyKm: data.latest.weekly_distance?.numeric_value ?? null, longestKm: data.latest.longest_run?.numeric_value ?? null, recentLoggedWeeklyKm: base.weeklyKm, recentLoggedLongestKm: base.longestKm });
  const saved = limits.race_day_centre ? await must(db.from("race_day_plans").select("*").eq("goal_id", goal.id).maybeSingle()) : null, days = diffDays(today, goal.race_date);
  const race = raceConditions(goal, runner.profile.timezone), course = courseOf(goal);
  const list = (x: unknown, d: CheckItem[]) => (saved ? (x as CheckItem[]) : d);
  return (
    <div className="space-y-12">
      <PageHeader title="Race day" description={`${goal.race_name}${goal.race_location ? `, ${goal.race_location}` : ""}`} />
      <Card><dl className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4 [&_.figure]:text-5xl"><Metric label="Date" value={formatDate(goal.race_date, "medium")} /><Metric label="Days to go" value={<span className="text-brand">{days}</span>} /><Metric label="Target finish" value={goal.target_finish_seconds ? formatClock(goal.target_finish_seconds) : "To finish"} />{limits.race_day_centre && <Metric label="Estimated pace range" value={p ? formatPaceRange(p.paceMin, p.paceMax, units) : "–"} note={p ? `${formatClock(p.low)} to ${formatClock(p.high)}` : "Needs a race result"} />}</dl></Card>
      <RaceGlance race={race} name={goal.race_name} date={goal.race_date} units={units} note={knownRace(goal.race_key)?.note} />
      {race && limits.race_day_centre && <Countdown race={race} date={goal.race_date} today={today} units={units} />}
      <Notice title="Your plan, not official race information">Marathon IQ is not connected with the race. Conditions, times, splits and fuelling here are estimates or your own notes. Start times, course, aid stations, cut-offs and medical advice must come from the race organiser.</Notice>
      {limits.race_day_centre ? (
        <><CourseCard course={course} units={units} />
        <RaceDayForm baseline={p ? Math.round(p.seconds / 60) * 60 : null} course={course} race={race} key={saved?.updated_at ?? "new"} units={units} compare={limits.analytics_level === "advanced"} estimate={p ? `${formatClock(p.low)} to ${formatClock(p.high)}` : null} target={goal.target_finish_seconds ? formatClock(goal.target_finish_seconds) : null}
          initial={{ pacing_strategy: (saved?.pacing_strategy as PacingStrategy) ?? (goal.goal_type === "finish" ? "conservative_start" : "even"), planned_finish: show.clock(saved ? saved.planned_finish_seconds : goal.target_finish_seconds ?? p?.seconds), fuel_products: saved?.fuel_products ?? "", fuel_strategy: saved?.fuel_strategy ?? "", fuel_interval_minutes: show.num(saved?.fuel_interval_minutes), carbs_per_serving: show.num(saved?.carbs_per_serving), hydration_notes: saved?.hydration_notes ?? "", travel_notes: saved?.travel_notes ?? "", race_notes: saved?.race_notes ?? "", kit_checklist: list(saved?.kit_checklist, KIT), prep_checklist: list(saved?.prep_checklist, PREP) }} /></>
      ) : <EmptyState icon={Lock} title="Plan your race in detail" action={<Button asChild><Link href="/app/subscription">See plans</Link></Button>}>Premium adds a dated countdown for your race, split times that follow its hills, a fuelling schedule, and kit and preparation checklists.</EmptyState>}
    </div>
  );
}
