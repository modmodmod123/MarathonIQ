import Link from "next/link";
import { Card, Notice } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/format";
import { raceCountdown, raceFacts } from "@/lib/training/race";
import type { RaceConditions } from "@/lib/training/types";
import type { Units } from "@/lib/units";

const edit = "/app/profile?tab=goal";
/** The race at a glance: course, usual weather, altitude and time difference. */
export function RaceGlance({ race, name, date, units, note }: { race: RaceConditions | null; name: string; date: string; units: Units; note?: string }) {
  if (!race) return <Notice title="Tell us where your race is" action={<Button size="sm" asChild><Link href={edit}>Add race details</Link></Button>}>Choose its town and how hilly it is. Your plan and this page will then prepare you for its climbs, weather, altitude and time zone.</Notice>;
  return (
    <Card aria-label="Your race">
      <div className="flex flex-wrap items-start justify-between gap-4"><h2 className="title text-xl">What to expect at {name}</h2><Button variant="secondary" size="sm" asChild><Link href={edit}>Edit race details</Link></Button></div>
      <dl className="mt-6 grid gap-x-8 gap-y-8 sm:grid-cols-2">{raceFacts(race, units, formatDate(date, "month").split(" ")[0]).map((f) => <div key={f.key}><dt className="text-sm text-soft">{f.label}</dt><dd className="figure mt-1 text-4xl">{f.value}</dd><dd className="mt-2 text-[15px] text-soft">{f.detail}</dd></div>)}</dl>
      {note && <p className="mt-8 max-w-3xl text-[15px]"><span className="font-semibold">On the course: </span><span className="text-soft">{note}</span></p>}
      {race.place && <p className="mt-6 text-sm text-soft">Weather is a 20-year average for the area, not a forecast. Sources: <a className="underline underline-offset-4" href="https://power.larc.nasa.gov/">NASA POWER</a> (weather), <a className="underline underline-offset-4" href="https://www.geonames.org/">GeoNames</a> (towns, <a className="underline underline-offset-4" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>) and Copernicus DEM (altitude, © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018, provided under COPERNICUS by the European Union and ESA). We have combined and rounded their data.</p>}
    </Card>
  );
}
/** Dated steps up to race day. Past ones stay, so a runner who starts late can still catch up. */
export function Countdown({ race, date, today, units }: { race: RaceConditions; date: string; today: string; units: Units }) {
  const steps = raceCountdown(race, date, units), next = steps.findIndex((s) => s.date >= today);
  return (
    <Card aria-label="Countdown"><h2 className="title text-xl">Your countdown</h2><p className="mt-1 text-sm text-soft">What to do and when, for this race.</p>
      <ol className="mt-5 divide-y border-y">{steps.map((s, n) => (
        <li key={s.title} className="grid gap-1 py-4 sm:grid-cols-[150px_1fr] sm:gap-6"><p className="text-[15px] text-soft">{s.date < today ? `By ${formatDate(s.date, "day")}` : formatDate(s.date, "short")}{n === next && <span className="ml-2 font-semibold text-brand sm:ml-0 sm:block">Next</span>}</p>
          <div><h3 className="font-semibold">{s.title}</h3><p className="mt-1 max-w-3xl text-[15px] text-soft">{s.text}</p></div></li>))}</ol>
    </Card>
  );
}
