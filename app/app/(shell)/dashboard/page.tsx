import { ArrowRight, CalendarPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdjustmentCard, BuildPlanButton, PausedBanner, ReviewBanner } from "@/components/dashboard/adjustment";
import { Notifications } from "@/components/dashboard/notifications";
import { ReadinessSummary } from "@/components/dashboard/readiness";
import { KIND, PHASE, Status, statusOf } from "@/components/training/kind";
import { SessionPanel } from "@/components/training/session-panel";
import { TargetLine } from "@/components/training/target";
import { MiniBars } from "@/components/analytics/mini-bars";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, EmptyState, Figure, Notice, Progress } from "@/components/ui/surface";
import { SourceCredit } from "@/components/app/source-credit";
import { requireOnboarded } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatDate, plural } from "@/lib/format";
import { describeAdjustment } from "@/lib/services/adjustments";
import { refreshOncePerDay } from "@/lib/services/notifications";
import { loadRunnerData, missingData, must } from "@/lib/services/profile";
import { loadActivities, loadCheckins, loadPending, loadPlan, loadWorkouts } from "@/lib/services/training";
import { insight } from "@/lib/training/insight";
import { addDays, diffDays, mondayOf } from "@/lib/training/dates";
import { predictMarathon } from "@/lib/training/paces";
import { byWeek, marathonIqScore, weekSummary } from "@/lib/training/stats";
import type { RacePerformance } from "@/lib/training/types";
import { formatDistance, formatDuration, localiseText } from "@/lib/units";

export const metadata: Metadata = { title: "Dashboard" };
export default async function Page({ searchParams }: PageProps<"/app/dashboard">) {
  const runner = await requireOnboarded(), { db, user, profile, units, today, limits } = runner, { welcome, notifications } = await searchParams;
  await refreshOncePerDay(runner);
  const plan = await loadPlan(runner);
  const [workouts, activities, checkins, pending, goal, races, notes] = await Promise.all([
    loadWorkouts(runner, addDays(today, -56), addDays(today, 400)), loadActivities(runner, addDays(today, -84)), loadCheckins(runner, addDays(today, -14)), loadPending(runner),
    must(db.from("marathon_goals").select("*").eq("user_id", user.id).eq("is_active", true).maybeSingle()), must(db.from("race_performances").select("*").eq("user_id", user.id).order("race_date")),
    must(db.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(12)),
  ]);
  const active = plan?.status === "active";
  // Setup asks only for the essentials. For the first four weeks, this offers the answers that would improve the plan most.
  const more = active && diffDays(profile.created_at.slice(0, 10), today) < 28 ? missingData(await loadRunnerData(runner)).slice(0, 4) : [];
  const next = active ? workouts.find((w) => w.scheduled_date >= today && w.completion_status === "planned" && w.workout_type !== "rest") : undefined;
  const week = weekSummary(workouts, activities, today), days = Array.from({ length: 7 }, (_, n) => addDays(week.start, n));
  const perf: RacePerformance[] = races.map((r) => ({ distance: r.distance_type as "5k", seconds: r.finish_seconds, date: r.race_date }));
  const predict = (rs: RacePerformance[], on: string) => predictMarathon({ races: rs, today: on, weeklyKm: 45, longestKm: null, recentLoggedWeeklyKm: null, recentLoggedLongestKm: null })?.seconds ?? null;
  const first = perf.length > 1 ? predict([perf[0]], perf[0].date) : null, last = perf.length > 1 ? predict([perf.at(-1)!], perf.at(-1)!.date) : null;
  const score = marathonIqScore({ today, workouts, activities, checkins, races: perf, predictions: first && last ? { first, latest: last } : null, longRunTargetKm: plan?.assessment.longestRunKm ?? null });
  const weeks = byWeek(activities, addDays(mondayOf(today), -49), today);
  const toRace = goal ? diffDays(today, goal.race_date) : null;
  const phase = workouts.find((w) => w.scheduled_date >= today)?.phase;
  const tip = insight({ today, workouts, activities, checkins, daysToRace: toRace, units });
  const showNotes = Boolean(notifications) || notes.some((n) => !n.read_at);
  const locked = limits.visible_plan_weeks != null && active && !next;

  return (
    <div className="space-y-12 sm:space-y-16">
      <div className="space-y-5">
        <header><h1 className="title text-2xl sm:text-3xl">{welcome ? `Your plan is ready, ${profile.first_name}` : `Hello, ${profile.first_name}`}</h1>
          {welcome && <p className="mt-2 text-soft">This is where every week starts. Begin with your first session, or see your <Link className="text-ink underline underline-offset-4" href="/app/training-plan">whole plan</Link>.</p>}
          {active && plan.start_date > today && <p className="mt-2 text-soft">Your plan starts on {formatDate(plan.start_date, "weekday")}. Until then, keep running as you normally do.</p>}<SourceCredit className="mt-2" /></header>
        {welcome && plan?.assessment.warnings.map((w) => <Notice key={w} tone="warning">{localiseText(w, units)}</Notice>)}
        {plan?.status === "paused" && <PausedBanner />}
        {pending.map((a) => <AdjustmentCard key={a.id} a={describeAdjustment(a, workouts)} />)}
        {plan?.needs_review && active && <ReviewBanner reason={plan.review_reason ?? "Your profile has changed."} />}
        {!plan && <EmptyState icon={CalendarPlus} title="You have no active plan" action={goal && toRace! > 0 ? <BuildPlanButton /> : <Button asChild><Link href="/app/profile?tab=goal">Set your next marathon</Link></Button>}>{goal && toRace! > 0 ? `${goal.race_name} is ${plural(toRace!, "day")} away. We can build your plan now.` : goal && toRace! < 0 ? "Your last race has passed. Well done for getting there. Choose your next marathon when you are ready." : "Choose a marathon and we will build your plan."}</EmptyState>}
        <div className="grid gap-x-10 gap-y-8 xl:grid-cols-[minmax(0,1fr)_260px]">
          {next ? (
            <SessionPanel when={next.scheduled_date === today ? "Today" : next.scheduled_date === addDays(today, 1) ? "Tomorrow" : formatDate(next.scheduled_date, "weekday")} title={next.title} distance={next.target_distance ? formatDistance(next.target_distance, units) : null} time={formatDuration(next.target_duration_seconds)} target={<TargetLine w={next} units={units} className="mt-5 font-semibold" />}
              action={<Button size="lg" className="max-sm:w-full" asChild><Link href={`/app/workout/${next.id}`}>{next.scheduled_date === today ? "Start workout" : "View workout"}<ArrowRight aria-hidden /></Link></Button>} />
          ) : locked ? (
            <div className="field-brand flex flex-col items-start justify-between gap-8 p-5 sm:p-8"><div><h2 className="display text-3xl sm:text-5xl">Your next weeks are ready</h2><p className="mt-4 max-w-prose">The Free plan includes the first {limits.visible_plan_weeks} weeks. Upgrade to see and follow the rest of your plan.</p></div><Button size="lg" asChild><Link href="/app/subscription">See plans</Link></Button></div>
          ) : plan ? <p className="bg-surface p-5 text-soft sm:p-8">{plan.status === "paused" ? "Your plan is paused." : "Nothing is scheduled."}</p> : null}
          {goal && toRace != null && toRace >= 0 && (
            <section aria-label="Race countdown" className="flex flex-col justify-end border-t border-muted/60 pt-5 xl:border-0 xl:pt-0">
              <p className="figure text-[clamp(96px,13vw,168px)]">{toRace}</p><p className="title mt-3 text-xl">{toRace === 1 ? "day" : "days"} to {goal.race_name}</p>{phase && active && <p className="mt-1 text-[15px] text-soft">{PHASE[phase].label}</p>}
            </section>
          )}
        </div>
      </div>

      <Card>
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3"><h2 className="title text-xl">This week</h2><p className="flex items-end gap-3"><Figure text={formatDistance(week.done, units)} className="text-6xl" />{" "}<span className="pb-0.5 text-soft">of {formatDistance(week.planned, units)}</span></p></div>
        <Progress className="mt-5" value={week.percent} label="Weekly distance completed" />
        <ol className="mt-6 grid max-sm:divide-y sm:grid-cols-7 sm:gap-4">
          {days.map((d) => {
            const w = workouts.find((x) => x.scheduled_date === d), rest = !w || w.workout_type === "rest", now = d === today;
            const inner = <><span className={cn("w-12 shrink-0 text-[15px] sm:w-auto", now ? "font-bold text-brand" : "text-soft")}>{formatDate(d, "short").slice(0, 3)}{now && <span className="sr-only"> (today)</span>}</span>{rest ? <span className="text-[15px] text-soft">{w ? "Rest" : "–"}</span> : <><span className="min-w-0 flex-1 sm:flex-none"><span className="block text-[15px] font-semibold">{KIND[w.workout_type].short}</span>{w.target_distance ? <Figure text={formatDistance(w.target_distance, units)} className="mt-1.5 block text-3xl" /> : null}</span><Status status={statusOf(w, today)} iconOnly /></>}</>;
            const box = "flex min-h-14 items-center gap-3 py-2.5 sm:h-full sm:flex-col sm:items-start sm:gap-2";
            return <li key={d} className={cn(!w && !now && "max-sm:hidden")}>{rest ? <div className={box}>{inner}</div> : <Link href={`/app/workout/${w.id}`} className={cn(box, "underline-offset-4 hover:underline")}>{inner}</Link>}</li>;
          })}
        </ol>
      </Card>

      {more.length > 0 && (
        <Card>
          <h2 className="title text-xl">Make your plan fit you better</h2>
          <p className="mt-1 max-w-prose text-soft">Your plan works as it is. Add any of these when you have a moment, and we will offer to update it.</p>
          <ul className="mt-4 divide-y border-y">{more.map((m) => <li key={m.label} className="py-3"><Link className="font-semibold underline decoration-muted underline-offset-4 hover:decoration-brand" href={m.step === "metrics" ? "/app/fitness" : `/app/profile?tab=${m.step}`}>{m.label}</Link><p className="mt-0.5 text-[15px] text-soft">{m.why}</p></li>)}</ul>
        </Card>
      )}

      <div className="grid gap-x-10 gap-y-12 md:grid-cols-2 xl:grid-cols-3">
        <ReadinessSummary checkins={checkins} today={today} />
        <Card>
          <h2 className="title text-xl">Marathon IQ Score</h2>
          {score.overall != null ? <p className="figure mt-6 text-8xl">{score.overall}</p> : <p className="mt-6 text-soft">Builds up as you train. Log your first sessions to see it.</p>}
          <details className="group mt-5"><summary className="inline-flex min-h-11 items-center text-[15px] font-semibold underline decoration-muted underline-offset-4 hover:decoration-brand">What goes into it</summary>
            <ul className="mt-3 space-y-4">{score.categories.map((c) => <li key={c.key}><div className="flex justify-between gap-4 text-[15px]"><span className="font-semibold">{c.label}</span><span className="num font-semibold">{c.score ?? "–"}</span></div><p className="mt-0.5 text-sm text-soft">{c.explanation}</p></li>)}</ul></details>
          <p className="mt-2 text-sm text-soft">A progress indicator, not a medical measurement.</p>
        </Card>
        <Card className="md:max-xl:col-span-2"><h2 className="title text-xl">Coach insight</h2><p className="mt-6 max-w-prose text-xl leading-snug">{tip.text}</p><p className="mt-3 text-sm text-soft">Based on {tip.basis}.</p><Button variant="link" size="bare" className="mt-4 min-h-11" asChild><Link href={`/app/coach?ask=${encodeURIComponent(tip.ask)}`}>Ask your coach</Link></Button></Card>
      </div>

      <Card>
        <CardHeader title="Last 8 weeks" action={<Link href="/app/progress" className="text-[15px] font-semibold whitespace-nowrap underline decoration-muted underline-offset-4 hover:decoration-brand">All progress</Link>} />
        <MiniBars data={weeks.map((w) => ({ label: `Week of ${formatDate(w.start, "day")}`, tick: formatDate(w.start, "day"), value: w.km, text: formatDistance(w.km, units) }))} empty="Your weekly distance appears here after your first logged run." />
      </Card>
      {showNotes && <Card id="notifications" className="scroll-mt-20"><h2 className="title mb-3 text-xl">Notifications</h2><Notifications items={notes.map((n) => ({ ...n, message: localiseText(n.message, units) }))} /></Card>}
      {limits.visible_plan_weeks != null && !locked && plan && <Notice title={`You are on the Free plan, which shows weeks 1 to ${limits.visible_plan_weeks}`} action={<Button size="sm" variant="secondary" asChild><Link href="/app/subscription">Compare plans</Link></Button>}>Premium opens your whole plan, adapts it to your check-ins, and adds coaching and full analytics.</Notice>}
    </div>
  );
}
