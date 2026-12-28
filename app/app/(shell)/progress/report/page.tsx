import { ArrowLeft, Download, Footprints, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/analytics/print-button";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/surface";
import { SourceCredit } from "@/components/app/source-credit";
import { requireOnboarded } from "@/lib/auth";
import { formatDate, plural } from "@/lib/format";
import { loadActivities, loadCheckins, loadWorkouts } from "@/lib/services/training";
import { addDays } from "@/lib/training/dates";
import { trainingReport } from "@/lib/training/report";
import { formatClock, formatDistance, formatPace } from "@/lib/units";

export const metadata: Metadata = { title: "Training report" };
export default async function Page() {
  const runner = await requireOnboarded(), { today, units, limits, profile } = runner, from = addDays(today, -55);
  const back = <Link href="/app/progress" className="mb-6 inline-flex h-11 items-center gap-2 text-[15px] text-soft hover:text-ink print:hidden"><ArrowLeft className="size-4" aria-hidden />Progress</Link>;
  if (limits.analytics_level !== "advanced") return <>{back}<PageHeader title="Training report" /><EmptyState icon={Lock} title="The training report is part of Elite" action={<Button asChild><Link href="/app/subscription">Compare plans</Link></Button>}>Your last four weeks next to the four before: distance, effort, completion, load and readiness, on one page to print or share with a coach.</EmptyState></>;
  const [activities, workouts, checkins] = await Promise.all([loadActivities(runner, from), loadWorkouts(runner, from, today), loadCheckins(runner, from)]);
  const r = trainingReport({ today, activities, workouts, checkins }), { now, before } = r, none = "–", km = (n: number) => (n ? formatDistance(n, units) : none), pct = (n: number | null) => (n == null ? none : `${n}%`);
  const rows: [string, string, string][] = [
    ["Distance", km(now.km), km(before.km)], ["Runs a week", now.runs ? String(now.runsPerWeek) : none, before.runs ? String(before.runsPerWeek) : none], ["Time running", now.seconds ? formatClock(now.seconds) : none, before.seconds ? formatClock(before.seconds) : none],
    ["Average pace", now.pace ? formatPace(now.pace, units) : none, before.pace ? formatPace(before.pace, units) : none], ["Longest run", km(now.longest), km(before.longest)], ["Planned sessions done", now.due ? `${now.done} of ${now.due}` : none, before.due ? `${before.done} of ${before.due}` : none],
    ["Easy running time", pct(now.effort.easy), pct(before.effort.easy)], ["Moderate running time", pct(now.effort.moderate), pct(before.effort.moderate)], ["Hard running time", pct(now.effort.hard), pct(before.effort.hard)],
    ["Training load, points", now.load == null ? none : String(now.load), before.load == null ? none : String(before.load)], ["Average readiness estimate", r.readiness == null ? none : `${r.readiness} / 100`, r.readinessBefore == null ? none : `${r.readinessBefore} / 100`],
  ];
  const cell = "py-2.5 pl-4 text-right";
  return (
    <>{back}
      <PageHeader title="Training report" description={`${profile.first_name}, ${formatDate(now.from, "medium")} to ${formatDate(now.to, "medium")}`}><div className="flex flex-wrap gap-2 print:hidden"><PrintButton /><Button variant="secondary" asChild><a href="/api/report" download><Download aria-hidden />Download CSV</a></Button></div></PageHeader><SourceCredit className="-mt-3 mb-6" />
      {!now.runs && !before.runs ? <EmptyState icon={Footprints} title="Nothing to report yet" action={<Button asChild><Link href="/app/calendar">Open my calendar</Link></Button>}>Log a run, and your report starts to fill in.</EmptyState> : (
        <div className="space-y-6">
          <Card><h2 className="mb-3 text-lg font-semibold">Four weeks compared</h2><div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Four weeks compared"><table className="num w-full text-[15px]"><thead className="text-sm text-soft"><tr><th className="py-2 text-left font-medium">Measure</th><th className="py-2 pl-4 text-right font-medium">Last 4 weeks</th><th className="py-2 pl-4 text-right font-medium">4 weeks before</th></tr></thead><tbody className="divide-y">{rows.map(([label, a, b]) => <tr key={label}><th scope="row" className="py-2.5 text-left font-normal text-soft">{label}</th><td className={`${cell} font-semibold whitespace-nowrap`}>{a}</td><td className={`${cell} whitespace-nowrap text-soft`}>{b}</td></tr>)}</tbody></table></div>
            <p className="mt-4 text-sm text-soft">Built from what you logged. {now.effort.scored ? `Effort shares for the last four weeks use the ${plural(now.effort.scored, "run")} with a time and an effort score.` : "Effort shares appear once your runs have a time and an effort score."} Load is minutes multiplied by effort. Readiness is an estimate from your check-ins.</p></Card>
          <Card><h2 className="mb-3 text-lg font-semibold">Week by week</h2><div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Week by week"><table className="num w-full text-[15px]"><thead className="text-sm text-soft"><tr><th className="py-2 text-left font-medium">Week of</th><th className="py-2 pl-4 text-right font-medium">Distance</th><th className="py-2 pl-4 text-right font-medium">Runs</th><th className="py-2 pl-4 text-right font-medium">Longest</th><th className="py-2 pl-4 text-right font-medium">Load</th></tr></thead><tbody className="divide-y">{r.weeks.map((w) => <tr key={w.start}><th scope="row" className="py-2.5 text-left font-normal whitespace-nowrap">{formatDate(w.start, "day")}</th><td className={`${cell} whitespace-nowrap`}>{km(w.km)}</td><td className={cell}>{w.runs || none}</td><td className={`${cell} whitespace-nowrap`}>{km(w.longest)}</td><td className={cell}>{w.load ?? none}</td></tr>)}</tbody></table></div></Card>
          {r.notes.length > 0 && <Card><h2 className="mb-3 text-lg font-semibold">What stands out</h2><ul className="list-disc space-y-2 pl-5 text-soft">{r.notes.map((n) => <li key={n}>{n}</li>)}</ul><p className="mt-4 text-sm text-soft">General training observations, not medical advice.</p></Card>}
        </div>
      )}
    </>
  );
}
