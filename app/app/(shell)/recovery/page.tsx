import { ShieldOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Chart } from "@/components/analytics/charts";
import { AdjustmentCard } from "@/components/dashboard/adjustment";
import { BAND } from "@/components/dashboard/readiness";
import { CheckinForm } from "@/components/recovery/checkin";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, Metric, Notice, PageHeader, Progress, Tag } from "@/components/ui/surface";
import { SourceCredit } from "@/components/app/source-credit";
import { requireOnboarded } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { HOW_LABEL, METRIC_LABEL, SOURCE_LABEL } from "@/lib/metrics";
import { metricText } from "@/components/profile/summary";
import { describeAdjustment } from "@/lib/services/adjustments";
import { loadRunnerData } from "@/lib/services/profile";
import { loadCheckins, loadPending, loadWorkouts } from "@/lib/services/training";
import { addDays } from "@/lib/training/dates";
import { readiness } from "@/lib/training/readiness";
import { show } from "@/lib/validation/fields";

export const metadata: Metadata = { title: "Recovery" };
export default async function Page() {
  const runner = await requireOnboarded(), { today, units, limits } = runner, [data, checkins, pending, workouts] = await Promise.all([loadRunnerData(runner), loadCheckins(runner, addDays(today, -27)), loadPending(runner), loadWorkouts(runner, addDays(today, -7), addDays(today, 14))]);
  if (!data.healthConsent) return <><PageHeader title="Recovery" /><EmptyState icon={ShieldOff} title="Health information is switched off" action={<Button asChild><Link href="/app/settings?tab=privacy">Privacy settings</Link></Button>}>Check-ins record sleep, soreness and energy, which is health information. You chose not to share it, so nothing is collected. You can switch it on at any time.</EmptyState></>;
  const now = checkins.find((c) => c.checkin_date === today), r = now ? readiness(now) : null, days = Array.from({ length: 28 }, (_, n) => addDays(today, n - 27));
  const series = (get: (c: (typeof checkins)[number]) => number | null | undefined, text: (n: number) => string) => days.map((d) => { const c = checkins.find((x) => x.checkin_date === d), v = c ? get(c) ?? null : null; return { label: formatDate(d, "day"), full: formatDate(d, "weekday"), value: v, text: v == null ? "" : text(v), mark: d === today }; });
  const measured = (["resting_hr", "hrv", "sleep_duration", "sleep_quality"] as const).filter((t) => data.latest[t]);
  return (
    <div className="space-y-6">
      <PageHeader title="Recovery" description="How you feel is one of the best guides to how hard to train. One check-in a day is plenty." /><SourceCredit className="-mt-3 mb-6" />
      {pending.filter((p) => p.level >= 3).map((p) => <AdjustmentCard key={p.id} a={describeAdjustment(p, workouts)} />)}
      {now && (
        <Card><h2 className="text-lg font-semibold">Today&apos;s readiness</h2>
          {r ? <><p className="mt-3 flex items-center gap-3"><span className="num text-5xl font-bold tracking-tighter">{r.score}</span><span className="text-soft">out of 100</span><Tag tone={BAND[r.band].tone}>{BAND[r.band].label}</Tag></p><Progress value={r.score} label="Readiness estimate" className="mt-4 max-w-md" />
            <p className="mt-4 max-w-prose">{r.band === "low" ? `Take it gently today${r.drivers.length ? `. The main reasons are ${r.drivers.join(", ")}` : ""}. An easy run or a rest day will do more for you than pushing through.` : r.band === "moderate" ? "You are fine to train as planned. Start gently and ease off if it feels harder than it should." : "You are ready for the session you have planned. There is no need to add extra."}</p>
            <p className="mt-2 text-sm text-soft">An estimate from {r.answered} answers you gave today. It is not a medical measurement.</p></>
            : <p className="mt-2 text-soft">Answer three or more questions to see a readiness estimate.</p>}
          {!limits.adaptive_training && <p className="mt-4 border-t pt-4 text-[15px] text-soft">Your check-in is saved. With Premium, your plan also uses it to suggest changes. <Link className="text-ink underline underline-offset-4" href="/app/subscription">Compare plans</Link></p>}</Card>
      )}
      <Card><h2 className="mb-5 text-lg font-semibold">{now ? "Edit today's check-in" : "Daily check-in"}</h2>
        <CheckinForm key={now?.updated_at ?? "new"} saved={Boolean(now)} defaults={{ sleep_duration: show.num(now?.sleep_duration), sleep_quality: now?.sleep_quality ?? null, energy_level: now?.energy_level ?? null, soreness_level: now?.soreness_level ?? null, stress_level: now?.stress_level ?? null, recovery_rating: now?.recovery_rating ?? null, pain_reported: now?.pain_reported ?? "none", notes: now?.notes ?? "" }} /></Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Chart title="Readiness" description="Estimate out of 100, last 28 days" kind="bar" max={100} unit="Score" data={series((c) => readiness(c)?.score, (n) => `${n} out of 100`)} empty="Appears after your first check-in with three or more answers." />
        <Chart title="Sleep" description="Hours you reported, last 28 days" kind="bar" unit="Hours" data={series((c) => c.sleep_duration, (n) => `${n} hours`)} empty="Appears once you record your sleep." />
      </div>
      <Card><h2 className="text-lg font-semibold">Recovery measurements</h2>
        {measured.length ? <dl className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-4">{measured.map((t) => { const m = data.latest[t]!; return <Metric key={t} label={METRIC_LABEL[t]} value={metricText(t, m.numeric_value, units)} note={`${HOW_LABEL[m.measurement_type]}, ${SOURCE_LABEL[m.source].replace("Entered by you", "entered by you")}, ${formatDate(m.recorded_at, "day")}`} />; })}</dl>
          : <p className="mt-2 max-w-prose text-[15px] text-soft">No resting heart rate or heart rate variability yet. Add them under <Link href="/app/fitness" className="text-ink underline underline-offset-4">Fitness data</Link>, or connect a device in <Link href="/app/settings?tab=integrations" className="text-ink underline underline-offset-4">Settings</Link>.</p>}</Card>
      <Notice title="When to get help">See a doctor for chest pain, fainting, unusual breathlessness, or tiredness that does not lift after a couple of weeks of easier training. See a physiotherapist for pain that changes how you run or lasts more than a few days.</Notice>
    </div>
  );
}
