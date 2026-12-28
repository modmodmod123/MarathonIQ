import { Lock, Route } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdjustmentCard, PausedBanner, ReviewBanner } from "@/components/dashboard/adjustment";
import { KIND, KindIcon, PHASE, Status, statusOf } from "@/components/training/kind";
import { PlanShape } from "@/components/training/plan-shape";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Metric, PageHeader, Tag } from "@/components/ui/surface";
import { requireOnboarded } from "@/lib/auth";
import { formatDate, plural } from "@/lib/format";
import { describeAdjustment } from "@/lib/services/adjustments";
import { must } from "@/lib/services/profile";
import { loadPending, loadPlan, loadWorkouts, planShape } from "@/lib/services/training";
import { RUN_TYPES } from "@/lib/training/types";
import { formatDistance, formatPaceRange, localiseText } from "@/lib/units";

export const metadata: Metadata = { title: "Training plan" };
const ZONES = { recovery: "Recovery", easy: "Easy and long runs", marathon: "Marathon effort", tempo: "Tempo", threshold: "Threshold", interval: "Intervals" } as const;

export default async function Page() {
  const runner = await requireOnboarded(), { db, user, units, today, limits } = runner, plan = await loadPlan(runner);
  if (!plan) return <><PageHeader title="Training plan" /><EmptyState icon={Route} title="You have no active plan" action={<Button asChild><Link href="/app/profile?tab=goal">Set your next marathon</Link></Button>}>Choose a marathon and we will build a plan around your fitness, history and week.</EmptyState></>;
  const [workouts, pending, history, shape] = await Promise.all([loadWorkouts(runner, "2000-01-01", plan.end_date), loadPending(runner), must(db.from("plan_adjustments").select("*").eq("user_id", user.id).eq("status", "applied").order("resolved_at", { ascending: false }).limit(5)), planShape(runner, plan)]);
  const mine = workouts.filter((w) => w.scheduled_date >= shape[0].start || (w as { plan_id?: string }).plan_id === plan.id), a = plan.assessment, current = shape.find((w) => w.state === "current")?.week;
  const why = [
    `${a.runsPerWeek} runs a week, based on how often you run now and the days you have free.`, `Weeks start at about ${formatDistance(a.startingWeeklyKm, units, 0)} and build gradually, with a lighter week every few weeks.`,
    a.qualityPerWeek ? `No more than ${plural(a.qualityPerWeek, "key session")} a week, never on back-to-back days. Everything else is easy.` : "All running stays easy for now, so your body can adapt.", "The last weeks get shorter so you reach the start line fresh.",
  ];
  return (
    <div className="space-y-12">
      <PageHeader title={plan.plan_name} description={`${formatDate(plan.start_date, "medium")} to ${formatDate(plan.end_date, "medium")}. ${localiseText(a.summary, units)}`}><Button variant="secondary" asChild><Link href="/app/profile?tab=availability">Change availability</Link></Button></PageHeader>
      {plan.status === "paused" && <PausedBanner />}
      {pending.map((p) => <AdjustmentCard key={p.id} a={describeAdjustment(p, workouts)} />)}
      {plan.needs_review && plan.status === "active" && <ReviewBanner reason={plan.review_reason ?? "Your profile has changed."} />}
      <Card>
        <dl className="mb-12 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 [&_.figure]:text-6xl sm:[&_.figure]:text-7xl"><Metric label="Runs per week" value={a.runsPerWeek} /><Metric label="Starting week" value={formatDistance(a.startingWeeklyKm, units, 0)} /><Metric label="Biggest week" value={formatDistance(a.peakWeeklyKm, units, 0)} /><Metric label="Longest run" value={formatDistance(a.longestRunKm, units)} /></dl>
        <PlanShape weeks={shape} units={units} className="sm:[&_ol]:h-64" caption="Each bar is a week. The solid part is the long run. Shorter weeks are there on purpose, so you absorb the work." />
      </Card>
      <div className="grid gap-x-10 gap-y-12 lg:grid-cols-2">
        <Card><h2 className="title text-xl">Your training paces</h2><p className="mt-1 text-sm text-soft">{localiseText(a.paces.evidence, units)}. Treat them as a guide.</p>
          {Object.keys(a.paces.zones).length ? <dl className="mt-4 divide-y">{(Object.keys(ZONES) as (keyof typeof ZONES)[]).filter((z) => a.paces.zones[z]).map((z) => <div key={z} className="flex justify-between gap-4 py-2.5"><dt className="text-soft">{ZONES[z]}</dt><dd className="num font-semibold">{formatPaceRange(a.paces.zones[z]!.min, a.paces.zones[z]!.max, units)}</dd></div>)}</dl>
            : <p className="mt-4 text-[15px]">Your sessions use effort instead of pace. <Link className="underline underline-offset-4" href="/app/progress#races">Add a race result</Link> and we can estimate paces.</p>}</Card>
        <Card><h2 className="title text-xl">Why your plan looks like this</h2><ul className="mt-3 space-y-2.5 text-[15px] text-soft">{[...a.warnings, ...a.assumptions, ...why].map((x) => <li key={x}>{localiseText(x, units)}</li>)}</ul>
          {Boolean(a.raceFocus?.length) && <><h3 className="mt-6 font-semibold">Built for your race</h3><ul className="mt-2 space-y-2.5 text-[15px] text-soft">{a.raceFocus!.map((x) => <li key={x}>{localiseText(x, units)}</li>)}</ul><Link className="mt-3 inline-block text-[15px] underline underline-offset-4" href="/app/race-day">See your race guide</Link></>}
          {history.length > 0 && <><h3 className="mt-6 font-semibold">Recent changes</h3><ul className="mt-2 space-y-2 text-[15px]">{history.map((h) => <li key={h.id}>{h.title} <span className="text-soft">on {formatDate(h.resolved_at!, "short")}, {h.source === "runner" ? "by you" : h.source === "coach" ? "suggested by the coach" : "suggested by your plan"}</span></li>)}</ul></>}</Card>
      </div>
      <section aria-label="Week by week"><h2 className="display mb-6 text-3xl sm:text-4xl">Week by week</h2>
        <ol className="divide-y border-y">
          {shape.map((s) => {
            const items = mine.filter((w) => w.week_number === s.week), sessions = items.filter((w) => w.workout_type !== "rest"), did = sessions.filter((w) => w.completion_status === "completed" || w.completion_status === "partial").length;
            const head = <><span className="title w-24 shrink-0 text-lg">Week {s.week}</span><span className="min-w-0 flex-1 text-[15px] text-soft">{PHASE[s.phase].label}<span className="hidden sm:inline">, {formatDate(s.start, "day")}</span></span>{s.state === "current" && <Tag tone="brand">This week</Tag>}<span className="figure shrink-0 text-right text-2xl">{formatDistance(s.km, units)}</span></>;
            if (s.locked) return <li key={s.week} className="flex min-h-14 items-center gap-3 text-soft">{head}<Lock className="size-4 shrink-0" aria-label="Part of Premium" /></li>;
            return (
              <li key={s.week}><details open={s.week === current} className="group">
                <summary className="flex min-h-16 list-none items-center gap-3 hover:bg-surface [&::-webkit-details-marker]:hidden">{head}</summary>
                <p className="pb-4 text-sm text-soft">{PHASE[s.phase].note} {s.state !== "future" && `${did} of ${plural(sessions.length, "session")} done.`}</p>
                <ul className="divide-y border-t pb-6">{items.map((w) => (
                  <li key={w.id} className="flex min-h-12 items-center gap-3 py-2 text-[15px]"><span className="w-24 shrink-0 text-soft">{formatDate(w.scheduled_date, "short")}</span><KindIcon type={w.workout_type} className="size-4" />
                    {w.workout_type === "rest" ? <span className="flex-1 text-soft">Rest</span> : <Link href={`/app/workout/${w.id}`} className="min-w-0 flex-1 font-medium underline-offset-4 hover:underline">{w.title}</Link>}
                    {RUN_TYPES.has(w.workout_type) && <span className="num text-soft">{formatDistance(w.target_distance, units)}</span>}{w.workout_type !== "rest" && <Status status={statusOf(w, today)} iconOnly />}<span className="sr-only">{KIND[w.workout_type].label}</span></li>))}</ul>
              </details></li>
            );
          })}
        </ol>
        {shape.some((s) => s.locked) && <div className="mt-4 flex flex-wrap items-center justify-between gap-4 bg-surface p-5 sm:p-8"><p className="max-w-prose text-soft">The Free plan opens weeks 1 to {limits.visible_plan_weeks}. The rest of your plan is built and ready.</p><Button asChild><Link href="/app/subscription">See plans</Link></Button></div>}
      </section>
    </div>
  );
}
