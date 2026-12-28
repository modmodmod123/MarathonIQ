import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, Metric, Tag } from "@/components/ui/surface";
import { formatDate } from "@/lib/format";
import { addDays } from "@/lib/training/dates";
import { readiness, type Checkin } from "@/lib/training/readiness";

export const BAND = { low: { label: "Low", tone: "warning" }, moderate: { label: "Moderate", tone: "neutral" }, good: { label: "Good", tone: "success" } } as const;
export function ReadinessSummary({ checkins, today }: { checkins: Checkin[]; today: string }) {
  const c = checkins[0], r = c && readiness(c), out = (n: number | null) => (n == null ? "–" : `${n} / 5`);
  return (
    <Card className="flex flex-col">
      <h2 className="text-lg font-semibold">Recovery</h2>
      {c ? (
        <>
          <p className="mt-0.5 text-sm text-soft">Check-in from {c.checkin_date === today ? "today" : c.checkin_date === addDays(today, -1) ? "yesterday" : formatDate(c.checkin_date, "short")}</p>
          {r ? <p className="mt-4 flex items-center gap-3"><span className="num text-4xl font-bold tracking-tight">{r.score}</span><Tag tone={BAND[r.band].tone}>{BAND[r.band].label} readiness</Tag></p> : <p className="mt-4 text-soft">Answer three or more questions to see a readiness estimate.</p>}
          <dl className="mt-5 grid grid-cols-3 gap-3"><Metric label="Sleep" value={c.sleep_duration == null ? "–" : `${c.sleep_duration} h`} /><Metric label="Energy" value={out(c.energy_level)} /><Metric label="Soreness" value={out(c.soreness_level)} /></dl>
          <p className="mt-4 text-sm text-soft">Readiness is an estimate from your answers, out of 100. It is not a medical measurement.</p>
        </>
      ) : <p className="mt-2 text-[15px] text-soft">A quick check-in tells your plan how you are coping, so it can suggest easier days when you need them.</p>}
      <div className="mt-auto pt-5"><Button variant={c?.checkin_date === today ? "secondary" : "primary"} size="sm" asChild><Link href="/app/recovery">{c?.checkin_date === today ? "View recovery" : "Check in"}</Link></Button></div>
    </Card>
  );
}
