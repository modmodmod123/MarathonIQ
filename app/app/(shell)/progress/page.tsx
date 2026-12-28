import { Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Chart, type Point } from "@/components/analytics/charts";
import { AddRace, AddRun, DeleteItem } from "@/components/analytics/history";
import { ImportRun } from "@/components/app/import-run";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Metric, PageHeader, Tag } from "@/components/ui/surface";
import { SourceCredit } from "@/components/app/source-credit";
import { requireOnboarded } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { sourceName } from "@/lib/metrics";
import { must } from "@/lib/services/profile";
import { loadActivities, loadWorkouts } from "@/lib/services/training";
import { addDays, addMonths, firstOfMonth, mondayOf } from "@/lib/training/dates";
import { predictMarathon, RACE_KM, RACE_LABEL } from "@/lib/training/paces";
import { summarise } from "@/lib/training/report";
import { byMonth, byWeek, isRunActivity, recentBase, type Activity } from "@/lib/training/stats";
import { RUN_TYPES, type RaceDistance, type RacePerformance } from "@/lib/training/types";
import { distanceUnit, formatClock, formatDistance, formatPace, formatPaceRange, localiseText, toDisplayDistance, toDisplayPace } from "@/lib/units";

/** "Entered by you and Garmin Forerunner 265" */
const sources = (a: Activity) => [a, ...(a.also ?? [])].map((x, i) => { const n = sourceName(x.source, x.device); return i === 0 && (x.source === "manual" || x.source === "file_import") ? n.toLowerCase() : n; }).join(" and ");
export const metadata: Metadata = { title: "Progress" };
const RANGES = { "8w": ["8 weeks", 56], "3m": ["3 months", 91], "6m": ["6 months", 182], "1y": ["12 months", 364] } as const;
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export default async function Page({ searchParams }: PageProps<"/app/progress">) {
  const runner = await requireOnboarded(), { db, user, units, today, limits } = runner, q = await searchParams;
  const range = (typeof q.range === "string" && q.range in RANGES ? q.range : "3m") as keyof typeof RANGES, from = mondayOf(addDays(today, -RANGES[range][1] + 7)), full = limits.analytics_level !== "basic", advanced = limits.analytics_level === "advanced";
  const [all, workouts, races, consent, metrics] = await Promise.all([
    loadActivities(runner), loadWorkouts(runner, from, today), must(db.from("race_performances").select("*").eq("user_id", user.id).order("race_date", { ascending: false })), must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "health_data").maybeSingle()),
    must(db.from("runner_metrics").select("metric_type, numeric_value").eq("user_id", user.id).in("metric_type", ["weekly_distance", "longest_run"]).order("recorded_at", { ascending: false })),
  ]);
  const activities = all.filter((a) => a.date >= from && a.date <= today), weeks = byWeek(activities, from, today), monthsFrom = firstOfMonth(addMonths(today, range === "1y" ? -11 : -5)), months = byMonth(all.filter((a) => a.date >= monthsFrom), monthsFrom, today);
  const d = (km: number) => Math.round(toDisplayDistance(km, units) * 10) / 10, unit = distanceUnit(units), wk = (s: string) => ({ label: formatDate(s, "day"), full: `Week of ${formatDate(s, "medium")}` });
  const weekly: Point[] = weeks.map((w, n) => ({ ...wk(w.start), value: d(w.km), text: formatDistance(w.km, units), mark: n === weeks.length - 1 }));
  const monthly: Point[] = months.map((m, n) => ({ label: formatDate(m.start, "month").slice(0, 3), full: formatDate(m.start, "month"), value: d(m.km), text: formatDistance(m.km, units), mark: n === months.length - 1 }));
  const long: Point[] = weeks.map((w, n) => ({ ...wk(w.start), value: d(w.longest), text: formatDistance(w.longest, units), mark: n === weeks.length - 1 }));
  const easy = byWeek(activities.filter((a) => a.type === "easy" || a.type === "long" || a.type === "recovery" || a.type === "run"), from, today);
  const pace: Point[] = easy.map((w) => ({ ...wk(w.start), value: w.pace && toDisplayPace(w.pace, units), text: formatPace(w.pace, units) }));
  const hr: Point[] = easy.map((w) => ({ ...wk(w.start), value: w.hr, text: `${w.hr} bpm` }));
  const load: Point[] = weeks.map((w, n) => ({ ...wk(w.start), value: w.load, text: `${w.load} points`, mark: n === weeks.length - 1 }));
  const completion: Point[] = weeks.map((w, n) => {
    const due = workouts.filter((x) => mondayOf(x.scheduled_date) === w.start && x.workout_type !== "rest" && (x.scheduled_date < today || x.completion_status !== "planned")), done = due.filter((x) => x.completion_status === "completed" || x.completion_status === "partial").length;
    return { ...wk(w.start), value: due.length ? Math.round((done / due.length) * 100) : null, text: `${done} of ${due.length}`, mark: n === weeks.length - 1 };
  });
  const latest = (t: string) => metrics.find((m) => m.metric_type === t)?.numeric_value ?? null, base = recentBase(all, today), perf: RacePerformance[] = races.map((r) => ({ distance: r.distance_type as RaceDistance, seconds: r.finish_seconds, date: r.race_date }));
  const prediction = full ? predictMarathon({ races: perf, today, weeklyKm: latest("weekly_distance"), longestKm: latest("longest_run"), recentLoggedWeeklyKm: base.weeklyKm, recentLoggedLongestKm: base.longestKm }) : null;
  // Race history on one scale: average pace, since distances differ.
  const raceData: Point[] = [...races].reverse().map((r) => { const p = r.finish_seconds / RACE_KM[r.distance_type as RaceDistance]; return { label: formatDate(r.race_date, "day"), full: `${cap(RACE_LABEL[r.distance_type as RaceDistance])}, ${formatDate(r.race_date, "medium")}`, value: toDisplayPace(p, units), text: formatPace(p, units), note: formatClock(r.finish_seconds) }; });
  const best = (["5k", "10k", "half", "marathon"] as const).map((k) => ({ k, r: races.filter((r) => r.distance_type === k).sort((a, b) => a.finish_seconds - b.finish_seconds)[0] }));
  const runs = all.filter(isRunActivity), farthest = runs.filter((a) => a.km).sort((a, b) => b.km! - a.km!)[0], biggest = all.length ? byWeek(all, all.at(-1)!.date, today).sort((a, b) => b.km - a.km)[0] : null;

  const s = summarise(activities, workouts, from, today, today);

  return (
    <div className="space-y-12">
      <PageHeader title="Progress" description="Built only from sessions you log, files you import and devices you connect.">{full && <Button variant="secondary" asChild><Link href="/app/progress/report">Training report</Link></Button>}<AddRun units={units} today={today} health={Boolean(consent?.granted)} /></PageHeader><SourceCredit className="-mt-8" />
      <nav aria-label="Date range" className="inline-flex flex-wrap rounded-md border border-muted p-0.5">{Object.entries(RANGES).map(([k, [label]]) => <Link key={k} href={`/app/progress?range=${k}`} scroll={false} aria-current={k === range ? "page" : undefined} className={cn("grid h-10 place-items-center rounded-sm px-2 text-[15px] font-semibold sm:px-3.5", k === range ? "bg-ink text-bg" : "text-soft hover:text-ink")}>{label}</Link>)}</nav>
      <Card aria-label="Summary"><dl className="grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4 [&_.figure]:text-5xl sm:[&_.figure]:text-6xl">
        <Metric label="Runs a week" value={s.runs ? s.runsPerWeek : "–"} note={s.runs ? `${s.runs} in ${RANGES[range][0]}` : "No runs yet"} />
        <Metric label="Average pace" value={s.pace ? formatPace(s.pace, units) : "–"} note="All timed runs" />
        <Metric label="Training intensity" value={s.effort.easy == null ? "–" : `${s.effort.easy}% easy`} note={s.effort.easy == null ? "Needs runs with an effort score" : `${s.effort.moderate}% moderate, ${s.effort.hard}% hard, by time`} />
        <Metric label="Consistency" value={s.due ? `${Math.round((s.done / s.due) * 100)}%` : "–"} note={s.due ? `${s.done} of ${s.due} planned sessions` : "Appears after your first planned sessions"} />
      </dl></Card>
      <Chart title="Weekly mileage" description="Total distance run each week" kind="bar" unit={unit} data={weekly} empty="Log a run to see your weekly distance." />
      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
        {full && <Card><h2 className="flex items-center gap-2 title text-xl">Marathon prediction <Tag>Estimate</Tag></h2>
          {prediction ? (
            <><p className="figure mt-6 text-6xl sm:text-7xl">{formatClock(prediction.low)} to {formatClock(prediction.high)}</p>
              <dl className="mt-5 grid grid-cols-2 gap-5"><Metric label="Pace range" value={formatPaceRange(prediction.paceMin, prediction.paceMax, units)} /><Metric label="Confidence" value={cap(prediction.confidence)} /><Metric label="Worked out" value={formatDate(today, "medium")} /><Metric label="Main evidence" value={`${cap(RACE_LABEL[prediction.basedOn.distance])}, ${formatClock(prediction.basedOn.seconds)}`} note={formatDate(prediction.basedOn.date, "medium")} /></dl>
              <h3 className="mt-6 text-[15px] font-semibold">What went into it</h3><ul className="mt-2 space-y-1.5 text-[15px] text-soft">{prediction.factors.map((f) => <li key={f}>{localiseText(f, units)}</li>)}</ul>
              <p className="mt-4 text-sm text-soft">A guide, not a promise. Weather, course, pacing and fuelling can move a marathon time by many minutes.</p></>
          ) : <p className="mt-3 text-soft">We need a race or time trial from the last 12 months. Weekly distance alone is not enough to estimate a time honestly.</p>}</Card>}
        <Card id="races" className={cn("scroll-mt-24", !full && "lg:col-span-2")}><div className="flex items-start justify-between gap-4"><h2 className="title text-xl">Personal bests</h2><AddRace today={today} /></div>
          <dl className="mt-5 grid grid-cols-2 gap-5">{best.map(({ k, r }) => <Metric key={k} label={cap(RACE_LABEL[k])} value={r ? formatClock(r.finish_seconds) : "–"} note={r ? formatDate(r.race_date, "medium") : "No result yet"} />)}
            <Metric label="Longest logged run" value={farthest ? formatDistance(farthest.km, units) : "–"} note={farthest && formatDate(farthest.date, "medium")} /><Metric label="Biggest logged week" value={biggest?.km ? formatDistance(biggest.km, units) : "–"} note={biggest?.km ? `Week of ${formatDate(biggest.start, "day")}` : undefined} /></dl>
          {races.length > 0 && <ul className="mt-6 divide-y border-t">{races.map((r) => <li key={r.id} className="flex items-center justify-between gap-3 py-1 text-[15px]"><span>{r.race_name ?? cap(RACE_LABEL[r.distance_type as RaceDistance])}<span className="block text-sm text-soft">{cap(RACE_LABEL[r.distance_type as RaceDistance])}, {formatDate(r.race_date, "medium")}</span></span><span className="flex items-center gap-2"><span className="num font-semibold">{formatClock(r.finish_seconds)}</span><DeleteItem kind="race" id={r.id} name="race result" /></span></li>)}</ul>}</Card>
      </div>

      {full ? (
        <details><summary className="title flex min-h-14 items-center border-t border-muted/60 pt-3 text-xl underline decoration-muted underline-offset-4 hover:decoration-brand">More charts</summary>
          <div className="mt-6 grid gap-x-10 gap-y-12 lg:grid-cols-2">
            <Chart title="Long-run progression" description="Longest single run each week" kind="bar" unit={unit} data={long} empty="Log a run to see how your long run grows." />
            <Chart title="Pace progression" description="Average pace of easy and long runs. Faster is higher." kind="line" format="clock" invert unit={`min /${unit}`} data={pace} minPoints={2} empty="Needs runs in at least two weeks, with distance and time." />
            <Chart title="Workout completion" description="Share of planned sessions done each week" kind="bar" unit="Done" max={100} data={completion} empty="Appears after your first planned sessions." />
            <Chart title="Monthly mileage" description="Total distance run each month" kind="bar" unit={unit} data={monthly} empty="Log a run to see your monthly distance." />
            {(advanced || !consent?.granted) && <Chart title="Heart-rate trend" description="Average heart rate on easy and long runs" kind="line" unit="bpm" data={hr} minPoints={2} empty={consent?.granted ? "Needs heart rate from runs in at least two weeks." : "Health information is switched off, so heart rate is not stored."} />}
            {advanced && <Chart title="Training-load trend" description="Minutes multiplied by perceived effort, added up each week. An estimate." kind="bar" unit="Points" data={load} empty="Log sessions with an effort score to see training load." />}
            {!advanced && consent?.granted && <EmptyState icon={Lock} title="Heart-rate and training-load trends" action={<Button size="sm" variant="secondary" asChild><Link href="/app/subscription">Compare plans</Link></Button>}>Part of Elite, for runners who record heart rate and effort regularly.</EmptyState>}
            <Chart title="Race history" description="Average pace of each race. Faster is higher." kind="line" format="clock" invert unit={`min /${unit}`} data={raceData} empty="Add a race result to start your race history." />
          </div>
        </details>
      ) : <EmptyState icon={Lock} title="More charts and your marathon estimate" action={<Button size="sm" asChild><Link href="/app/subscription">See plans</Link></Button>}>Premium adds monthly mileage, long-run and pace progression, race history and a marathon prediction built from your own results.</EmptyState>}
      <Card><h2 className="mb-2 title text-xl">Recent activity</h2>
        {all.length ? <ul className="divide-y">{all.slice(0, 15).map((a) => (
          <li key={a.id} className="flex min-h-14 items-center gap-4 py-1.5 text-[15px]"><div className="min-w-0 flex-1">{a.workoutId ? <Link href={`/app/workout/${a.workoutId}`} className="font-medium underline-offset-4 hover:underline">{a.title}</Link> : <span className="font-medium">{a.title}</span>}<p className="text-sm text-soft">{formatDate(a.date, "short")}, {sources(a)}</p></div>
            <p className="num text-right"><span className="font-semibold">{a.km ? formatDistance(a.km, units, 2) : a.seconds ? formatClock(a.seconds) : ""}</span>{a.km && a.seconds ? <span className="block text-sm text-soft">{formatClock(a.seconds)}, {formatPace(a.seconds / a.km, units)}</span> : null}</p>
            {!a.workoutId && (a.source === "manual" || a.source === "file_import") ? <DeleteItem kind="run" id={a.id} name="run" /> : <span className="w-11 max-sm:hidden" />}</li>))}</ul>
          : <p className="text-[15px] text-soft">Nothing logged yet. Open today&apos;s session and log it when you are done, or add a run you did outside the plan.</p>}</Card>
      <ImportRun />
    </div>
  );
}
