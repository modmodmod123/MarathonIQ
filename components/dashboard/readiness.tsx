import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/surface";
import { formatDate } from "@/lib/format";
import { addDays } from "@/lib/training/dates";
import { readiness, type Checkin } from "@/lib/training/readiness";

export const BAND = { low: { label: "Low", tone: "warning" }, moderate: { label: "Moderate", tone: "neutral" }, good: { label: "Good", tone: "success" } } as const;
export function ReadinessSummary({ checkins, today }: { checkins: Checkin[]; today: string }) {
  const c = checkins[0], r = c && readiness(c);
  return (
    <Card className="flex flex-col">
      <h2 className="title text-xl">Recovery</h2>
      {c ? (
        <>
                    {r ? <p className="mt-6 flex items-end gap-3"><span className="figure text-8xl">{r.score}</span><span className="title pb-1 text-lg">{BAND[r.band].label} readiness</span></p> : <p className="mt-4 text-soft">Answer three or more questions to see a readiness estimate.</p>}
          <p className="mt-4 text-sm text-soft">From your check-in {c.checkin_date === today ? "today" : c.checkin_date === addDays(today, -1) ? "yesterday" : `on ${formatDate(c.checkin_date, "short")}`}. An estimate out of 100, not a medical measurement.</p>
        </>
      ) : <p className="mt-6 text-soft">A quick check-in tells your plan how you are coping, so it can suggest easier days when you need them.</p>}
      <div className="mt-auto pt-5"><Button variant={c?.checkin_date === today ? "secondary" : "primary"} size="sm" asChild><Link href="/app/recovery">{c?.checkin_date === today ? "View recovery" : "Check in"}</Link></Button></div>
    </Card>
  );
}
