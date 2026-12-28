import { ArrowRight, CalendarPlus, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdjustmentCard, BuildPlanButton, PausedBanner, ReviewBanner } from "@/components/dashboard/adjustment";
import { Notifications } from "@/components/dashboard/notifications";
import { ReadinessSummary } from "@/components/dashboard/readiness";
import { KIND, KindIcon, PHASE, Status, statusOf } from "@/components/training/kind";
import { TargetLine } from "@/components/training/target";
import { MiniBars } from "@/components/analytics/mini-bars";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, EmptyState, Metric, Notice, Progress } from "@/components/ui/surface";
import { SourceCredit } from "@/components/app/source-credit";
import { requireOnboarded } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { formatDate, plural } from "@/lib/format";
import { describeAdjustment } from "@/lib/services/adjustments";
import { refreshOncePerDay } from "@/lib/services/notifications";
import { must } from "@/lib/services/profile";
import { loadActivities, loadCheckins, loadPending, loadPlan, loadWorkouts } from "@/lib/services/training";
import { insight } from "@/lib/training/insight";
import { addDays, diffDays, mondayOf } from "@/lib/training/dates";
import { predictMarathon } from "@/lib/training/paces";
import { byWeek, marathonIqScore, weekSummary } from "@/lib/training/stats";
import { RUN_TYPES, type RacePerformance } from "@/lib/training/types";
import { formatDistance, formatDuration } from "@/lib/units";

export const metadata: Metadata = { title: "Dashboard" };
export default async function Page({ searchParams }: PageProps<"/app/dashboard">) {
  const runner = await requireOnboarded(), { db, user, profile, units, today, limits } = runner, { welcome } = await searchParams;
  await refreshOncePerDay(runner);
  const plan = await loadPlan(runner);
  const [workouts, activities, checkins, pending, goal, races, notes] = await Promise.all([
    loadWorkouts(runner, addDays(today, -56), addDays(today, 400)), loadActivities(runner, addDays(today, -84)), loadCheckins(runner, addDays(today, -14)), loadPending(runner),
    must(db.from("marathon_goals").select("*").eq("user_id", user.id).eq("is_active", true).maybeSingle()), must(db.from("race_performances").select("*").eq("user_id", user.id).order("race_date")),
    must(db.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(12)),
  ]);
  const active = plan?.status === "active";
  const next = active ? workouts.find((w) => w.scheduled_date >= today && w.completion_status === "planned" && w.workout_type !== "rest") : undefined;
  const week = weekSummary(workouts, activities, today), days = Array.from({ length: 7 }, (_, n) => addDays(week.start, n));
  const perf: RacePerformance[] = races.map((r) => ({ distance: r.distance_type as "5k", seconds: r.finish_seconds, date: r.race_date }));
  const predict = (rs: RacePerformance[], on: string) => predictMarathon({ races: rs, today: on, weeklyKm: 45, longestKm: null, recentLoggedWeeklyKm: null, recentLoggedLongestKm: null })?.seconds ?? null;
  const first = perf.length > 1 ? predict([perf[0]], perf[0].date) : null, last = perf.length > 1 ? predict([perf.at(-1)!], perf.at(-1)!.date) : null;
  const score = marathonIqScore({ today, workouts, activities, checkins, races: perf, predictions: first && last ? { first, latest: last } : null, longRunTargetKm: plan?.assessment.longestRunKm ?? null });
  const weeks = byWeek(activities, addDays(mondayOf(today), -49), today);
  const toRace = goal ? diffDays(today, goal.race_date) : null;
  const phase = workouts.find((w) => w.scheduled_date >= today)?.phase;
  const milestone = active ? workouts.filter((w) => w.scheduled_date > today && w.workout_type === "long").reduce<(typeof workouts)[number] | null>((a, w) => (!a || (w.target_distance ?? 0) > (a.target_distance ?? 0) ? w : a), null) : null;
  const tip = insight({ today, workouts, activities, checkins, daysToRace: toRace, units });
  const locked = limits.visible_plan_weeks != null && active && !next;

  return (
    <div className="space-y-4 sm:space-y-6">
      <header><h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{welcome ? `Your plan is ready, ${profile.first_name}` : `Hello, ${profile.first_name}`}</h1>
        {welcome ? <p className="mt-2 text-soft">Here is where every week starts. Have a look at your <Link className="text-ink underline underline-offset-4" href="/app/training-plan">whole plan</Link>, or go straight to your first session.</p> : <p className="mt-1 text-soft lg:hidden">{formatDate(today, "weekday")}</p>}<SourceCredit className="mt-2" /></header>

      {plan?.status === "paused" && <PausedBanner />}
      {pending.map((a) => <AdjustmentCard key={a.id} a={describeAdjustment(a, workouts)} />)}
      {plan?.needs_review && active && <ReviewBanner reason={plan.review_reason ?? "Your profile has changed."} />}
      {!plan && <EmptyState icon={CalendarPlus} title="You have no active plan" action={goal && toRace! > 0 ? <BuildPlanButton /> : <Button asChild><Link href="/app/profile?tab=goal">Set your next marathon</Link></Button>}>{goal && toRace! > 0 ? `${goal.race_name} is ${plural(toRace!, "day")} away. We can build your plan now.` : goal && toRace! < 0 ? "Your last race has passed. Well done for getting there. Choose your next marathon when you are ready." : "Choose a marathon and we will build your plan."}</EmptyState>}

      {active && plan.start_date > today && <Notice title={`Your plan starts on ${formatDate(plan.start_date, "weekday")}`}>Until then, keep running as you normally do. There is no need to train extra to get ready.</Notice>}
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-3">
        <Card className="flex flex-col lg:col-span-2">
          <h2 className="text-sm font-medium text-soft">{next?.scheduled_date === today ? "Today's session" : "Next workout"}</h2>
          {next ? (
            <>
              <div className="mt-3 flex items-center gap-3"><KindIcon type={next.workout_type} className="size-7" /><p className="text-2xl font-bold tracking-tight sm:text-3xl">{next.title}</p></div>
              <p className="mt-1 text-soft">{next.scheduled_date === addDays(today, 1) ? "Tomorrow" : formatDate(next.scheduled_date, "weekday")}</p>
              <dl className="mt-6 flex flex-wrap gap-x-10 gap-y-4">
                {next.target_distance && <Metric large label="Distance" value={formatDistance(next.target_distance, units)} />}
                <Metric large label="Estimated time" value={formatDuration(next.target_duration_seconds)} />
              </dl>
              <TargetLine w={next} units={units} className="mt-4" />
              <p className="mt-4 mb-6 max-w-prose text-[15px] text-soft">{next.description}</p>
              <div className="mt-auto flex flex-wrap gap-2"><Button asChild><Link href={`/app/workout/${next.id}`}>{next.scheduled_date === today ? "Start workout" : "View workout"}<ArrowRight aria-hidden /></Link></Button><Button variant="ghost" asChild><Link href="/app/calendar">See calendar</Link></Button></div>
            </>
          ) : locked ? (
            <div className="mt-3"><p className="flex items-center gap-2 text-xl font-semibold"><Lock className="size-5 text-soft" aria-hidden />Your next weeks are ready</p><p className="mt-2 max-w-prose text-soft">The Free plan includes the first {limits.visible_plan_weeks} weeks. Upgrade to see and follow the rest of your plan.</p><Button className="mt-5" asChild><Link href="/app/subscription">See plans</Link></Button></div>
          ) : <p className="mt-3 text-soft">{plan?.status === "paused" ? "Your plan is paused." : "Nothing is scheduled."}</p>}
        </Card>

        <Card>
          <h2 className="text-sm font-medium text-soft">Race countdown</h2>
          {goal && toRace != null && toRace >= 0 ? (
            <>
              <p className="num mt-3 text-6xl font-bold tracking-tighter text-lime">{toRace}</p><p className="mt-1 text-soft">{toRace === 1 ? "day" : "days"} to {goal.race_name}</p>
              <dl className="mt-6 space-y-4">{phase && active && <Metric label="Current phase" value={PHASE[phase].label} note={PHASE[phase].note} />}{milestone && <Metric label="Upcoming milestone" value={`${formatDistance(milestone.target_distance, units)} long run`} note={formatDate(milestone.scheduled_date, "short")} />}</dl>
            </>
          ) : <p className="mt-3 text-soft">Set a race to start the countdown.</p>}
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader title="This week" action={<p className="num text-sm text-soft">{week.completed} of {plural(week.sessions, "session")}</p>} />
          <dl className="mb-4 grid grid-cols-3 gap-4"><Metric label="Planned" value={formatDistance(week.planned, units)} /><Metric label="Completed" value={formatDistance(week.done, units)} /><Metric label="Remaining" value={formatDistance(week.remaining, units)} /></dl>
          <div className="flex items-center gap-3"><Progress className="flex-1" value={week.percent} label="Weekly distance completed" /><span className="num text-sm font-semibold">{week.percent}%</span></div>
          <ol className="mt-6 grid gap-1.5 sm:grid-cols-7">
            {days.map((d) => {
              const w = workouts.find((x) => x.scheduled_date === d);
              const inner = <><span className={cn("w-10 shrink-0 text-sm sm:w-auto", d === today ? "font-semibold text-ink" : "text-soft")}>{formatDate(d, "short").slice(0, 3)}{d === today && <span className="sr-only"> (today)</span>}</span>{w ? <><KindIcon type={w.workout_type} /><span className="min-w-0 flex-1 text-[15px] font-medium sm:flex-none sm:text-sm">{KIND[w.workout_type].short}{w.target_distance ? <span className="num block text-sm font-normal text-soft">{formatDistance(w.target_distance, units)}</span> : null}</span>{w.workout_type !== "rest" && <Status status={statusOf(w, today)} iconOnly />}</> : <span className="text-sm text-soft">–</span>}</>;
              const box = cn("flex min-h-12 items-center gap-3 rounded-md border px-3 py-2 sm:h-full sm:flex-col sm:items-start sm:gap-2 sm:p-3", d === today ? "border-lime/50 bg-elevated" : "bg-surface");
              return <li key={d}>{w && w.workout_type !== "rest" ? <Link href={`/app/workout/${w.id}`} className={cn(box, "transition-colors hover:border-muted")}>{inner}</Link> : <div className={box}>{inner}</div>}</li>;
            })}
          </ol>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Training progress" description="Distance run in each of the last 8 weeks" action={<Link href="/app/progress" className="text-sm whitespace-nowrap text-soft underline underline-offset-4 hover:text-ink">All charts</Link>} />
          <MiniBars data={weeks.map((w) => ({ label: `Week of ${formatDate(w.start, "day")}`, tick: formatDate(w.start, "day"), value: w.km, text: formatDistance(w.km, units) }))} empty="Your weekly distance appears here after your first logged run." />
          <dl className="mt-6 grid grid-cols-2 gap-4 border-t pt-5 sm:grid-cols-3">
            <Metric label="Longest run, 8 weeks" value={weeks.some((w) => w.longest) ? formatDistance(Math.max(...weeks.map((w) => w.longest)), units) : "–"} />
            <Metric label="Runs done, 4 weeks" value={(() => { const due = workouts.filter((w) => w.scheduled_date < today && diffDays(w.scheduled_date, today) <= 28 && RUN_TYPES.has(w.workout_type)); return due.length ? `${due.filter((w) => w.completion_status === "completed" || w.completion_status === "partial").length} of ${due.length}` : "–"; })()} />
            <Metric label="Race results" value={races.length || "–"} />
          </dl>
        </Card>
        <ReadinessSummary checkins={checkins} today={today} />

        <Card className="lg:col-span-2">
          <div className="flex items-start justify-between gap-6"><div><h2 className="text-lg font-semibold">Marathon IQ Score</h2><p className="mt-0.5 max-w-prose text-sm text-soft">A progress indicator built from your own training. It is not a medical measurement.</p></div><p className="num text-5xl font-bold tracking-tighter">{score.overall ?? <span className="text-base font-normal tracking-normal text-soft">Building</span>}</p></div>
          <ul className="mt-6 space-y-4">{score.categories.map((c) => <li key={c.key}><div className="flex justify-between gap-4 text-[15px]"><span className="font-medium">{c.label}</span><span className="num font-semibold">{c.score ?? "–"}</span></div>{c.score != null && <Progress className="mt-1.5 h-1.5" tone="soft" value={c.score} label={c.label} />}<p className="mt-1 text-sm text-soft">{c.explanation}</p></li>)}</ul>
        </Card>
        <div className="space-y-4 sm:space-y-6">
          <Card><h2 className="text-lg font-semibold">Coach insight</h2><p className="mt-2 text-[15px]">{tip.text}</p><p className="mt-2 text-sm text-soft">Based on {tip.basis}.</p><Button variant="secondary" size="sm" className="mt-4" asChild><Link href={`/app/coach?ask=${encodeURIComponent(tip.ask)}`}>Ask your coach</Link></Button></Card>
          <Card id="notifications"><h2 className="mb-3 text-lg font-semibold">Notifications</h2><Notifications items={notes} /></Card>
        </div>
      </div>
      {limits.visible_plan_weeks != null && !locked && plan && <Notice title={`You are on the Free plan, which shows weeks 1 to ${limits.visible_plan_weeks}`} action={<Button size="sm" variant="secondary" asChild><Link href="/app/subscription">Compare plans</Link></Button>}>Premium opens your whole plan, adapts it to your check-ins, and adds coaching and full analytics.</Notice>}
    </div>
  );
}
