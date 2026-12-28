"use client";
import { Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { saveRaceDay } from "@/actions/training";
import { Button } from "@/components/ui/button";
import { Choices, Field, FormMessage, Input, Textarea } from "@/components/ui/form";
import { Card, Notice, Tag } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { fuelSchedule, PACING, splits, type PacingStrategy } from "@/lib/training/pacing";
import { courseCost, type CourseProfile } from "@/lib/training/course";
import { conditionCosts } from "@/lib/training/race";
import type { RaceConditions } from "@/lib/training/types";
import { formatClock, formatDistance, formatDuration, formatHeight, formatPace, KM_PER_MILE, parseClock, type Units } from "@/lib/units";

export interface CheckItem { id: string; label: string; done: boolean }
export interface RaceDayValues { pacing_strategy: PacingStrategy; planned_finish: string; fuel_products: string; fuel_strategy: string; fuel_interval_minutes: string; carbs_per_serving: string; hydration_notes: string; travel_notes: string; race_notes: string; kit_checklist: CheckItem[]; prep_checklist: CheckItem[] }

function Checklist({ title, items, onChange }: { title: string; items: CheckItem[]; onChange: (i: CheckItem[]) => void }) {
  const [text, setText] = useState("");
  const add = () => { const label = text.trim(); if (!label || items.length >= 60) return; onChange([...items, { id: crypto.randomUUID(), label: label.slice(0, 120), done: false }]); setText(""); };
  return (
    <Card aria-label={title}><div className="mb-3 flex items-baseline justify-between"><h2 className="title text-xl">{title}</h2><p className="num text-sm text-soft">{items.filter((i) => i.done).length} of {items.length}</p></div>
      <ul>{items.map((i) => (
        <li key={i.id} className="group flex items-center gap-2"><label className="flex min-h-11 flex-1 items-center gap-3 text-[15px]"><input type="checkbox" className="size-5 shrink-0 accent-brand" checked={i.done} onChange={(e) => onChange(items.map((x) => (x.id === i.id ? { ...x, done: e.target.checked } : x)))} /><span className={i.done ? "text-soft line-through" : ""}>{i.label}</span></label>
          <Button variant="ghost" size="icon" aria-label={`Remove ${i.label}`} onClick={() => onChange(items.filter((x) => x.id !== i.id))}><X /></Button></li>))}</ul>
      <div className="mt-3 flex gap-2"><Input aria-label={`Add to ${title.toLowerCase()}`} placeholder="Add an item" maxLength={120} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} /><Button variant="secondary" size="icon" aria-label="Add item" onClick={add}><Plus /></Button></div></Card>
  );
}
export function RaceDayForm({ initial, units, estimate, target, compare, course, race, baseline }: { baseline: number | null; initial: RaceDayValues; units: Units; estimate: string | null; target: string | null; compare: boolean; course: CourseProfile | null; race: RaceConditions | null }) {
  const router = useRouter(), [v, setV] = useState(initial), [dirty, setDirty] = useState(false), save = useAction(saveRaceDay, { onSuccess: () => { setDirty(false); router.refresh(); } });
  const set = <K extends keyof RaceDayValues>(k: K, value: RaceDayValues[K]) => { setV((o) => ({ ...o, [k]: value })); setDirty(true); }, err = save.result && !save.result.ok ? save.result.fields ?? {} : {};
  const finish = parseClock(v.planned_finish), valid = finish != null && finish >= 7200 && finish <= 32400, step = units === "metric" ? 5 : 5 * KM_PER_MILE;
  const table = useMemo(() => (valid ? splits(finish, v.pacing_strategy, step, course) : []), [valid, finish, v.pacing_strategy, step, course]);
  const all = useMemo(() => (valid && compare ? (Object.keys(PACING) as PacingStrategy[]).map((k) => ({ k, rows: splits(finish, k, step, course) })) : []), [valid, compare, finish, step, course]);
  const every = Number(v.fuel_interval_minutes), carbs = Number(v.carbs_per_serving), fuel = valid && every >= 10 && every <= 90 ? fuelSchedule(finish, every, carbs >= 5 ? carbs : null) : null;
  // Race results come from ordinary conditions, so the current estimate is the fair starting point. Without one we can only say how much to allow.
  const from = baseline ?? (valid ? finish : null), costs = race && from ? conditionCosts(race, from, course ? courseCost(course) : 0) : [], extra = costs.reduce((a, c) => a + c.seconds, 0), slower = baseline && extra ? baseline + extra : null;
  const allow = extra > 0 && (!slower || !valid || finish < slower - 60);
  const point = (km: number) => (Math.abs(km - 21.0975) < 0.01 ? "Halfway" : km > 42 ? "Finish" : formatDistance(km, units));
  return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); save.run(v); }} className="space-y-6">
      <Card><h2 className="title text-xl">Pacing</h2>
        <p className="mt-1 mb-5 text-sm text-soft">{estimate ? `Your current estimate is ${estimate}.` : "Add a recent race result and we can estimate a realistic range."}{target ? ` Your goal time is ${target}.` : ""}</p>
        <div className="space-y-6">
          <Field label="Finish time to plan around" hint="Hours, minutes, seconds. For example 3:45:00" error={err.planned_finish} className="max-w-60">{(a) => <Input {...a} value={v.planned_finish} onChange={(e) => set("planned_finish", e.target.value)} />}</Field>
          <Choices legend="Strategy" name="pacing" columns={3} value={v.pacing_strategy} onChange={(x) => set("pacing_strategy", x as PacingStrategy)} options={(Object.keys(PACING) as PacingStrategy[]).map((k) => ({ value: k, label: PACING[k].label, hint: PACING[k].description }))} />
        </div>
        {allow && <div className="mt-6 bg-surface p-4 sm:p-5"><p className="flex flex-wrap items-center gap-2 font-semibold">Expect to be slower here than on a flat, cool course <Tag>Estimate</Tag></p>
          <p className="mt-1 text-[15px] text-soft">Allow at least {formatDuration(extra)} more: {costs.map((c) => `${formatDuration(c.seconds)} for ${c.label}`).join(", ")}.{slower ? ` Your results point to about ${formatClock(baseline!)} in ordinary conditions, so about ${formatClock(slower)} here.` : " If your time already allows for this, leave it as it is."}</p>
          {slower && slower <= 32400 && <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => set("planned_finish", formatClock(slower))}>Plan around {formatClock(slower)}</Button>}</div>}
        {valid ? (
          <div className="mt-6 overflow-x-auto" tabIndex={0} role="region" aria-label="Estimated split times">
            <h3 className="mb-2 flex items-center gap-2 font-semibold">Split times <Tag>Estimate</Tag></h3>{course && <p className="mb-2 text-sm text-soft">Adjusted for the course, so the effort stays even: slower on climbs, a little quicker on descents.</p>}
            <table className="num w-full text-[15px]"><thead className="text-left text-sm text-soft"><tr><th className="py-2 pr-4 font-medium">Point</th><th className="py-2 pr-4 text-right font-medium">Clock</th><th className="py-2 pr-4 text-right font-medium">Pace</th>{course && <th className="py-2 pr-4 text-right font-medium whitespace-nowrap">Up or down</th>}{all.filter((x) => x.k !== v.pacing_strategy).map((x) => <th key={x.k} className="py-2 pl-4 text-right font-medium whitespace-nowrap">{PACING[x.k].label}</th>)}</tr></thead>
              <tbody className="divide-y">{table.map((r, n) => <tr key={r.km} className={point(r.km) === "Finish" || point(r.km) === "Halfway" ? "font-semibold" : ""}><td className="py-2 pr-4">{point(r.km)}</td><td className="py-2 pr-4 text-right">{formatClock(r.elapsed)}</td><td className="py-2 pr-4 text-right font-normal whitespace-nowrap text-soft">{formatPace(r.pace, units)}</td>{course && <td className="py-2 pr-4 text-right font-normal whitespace-nowrap text-soft">{r.climb! > 0 ? "+" : r.climb! < 0 ? "−" : ""}{formatHeight(Math.abs(r.climb!), units)}</td>}{all.filter((x) => x.k !== v.pacing_strategy).map((x) => <td key={x.k} className="py-2 pl-4 text-right font-normal text-soft">{formatClock(x.rows[n].elapsed)}</td>)}</tr>)}</tbody></table>
          </div>
        ) : <p className="mt-6 text-[15px] text-soft">Enter a time between 2:00:00 and 9:00:00 to see your splits.</p>}
      </Card>
      <Card><h2 className="title text-xl">Fuel and fluids</h2><p className="mt-1 mb-5 text-sm text-soft">Only use what you have practised on long runs. Nothing new on race day.</p>
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <Field label="Products you have practised with" optional error={err.fuel_products} className="sm:col-span-2">{(a) => <Textarea {...a} className="min-h-16" value={v.fuel_products} onChange={(e) => set("fuel_products", e.target.value)} />}</Field>
          <Field label="Take fuel every" optional error={err.fuel_interval_minutes}>{(a) => <Input {...a} inputMode="numeric" suffix="min" value={v.fuel_interval_minutes} onChange={(e) => set("fuel_interval_minutes", e.target.value)} />}</Field>
          <Field label="Carbohydrate per serving" optional hint="It is on the packet." error={err.carbs_per_serving}>{(a) => <Input {...a} inputMode="numeric" suffix="g" value={v.carbs_per_serving} onChange={(e) => set("carbs_per_serving", e.target.value)} />}</Field>
        </div>
        {fuel && <div className="mt-6"><h3 className="flex items-center gap-2 font-semibold">Your fuelling schedule <Tag>Estimate</Tag></h3><ol className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{fuel.items.map((i) => <li key={i.minute} className="num flex justify-between rounded-md border bg-surface px-3.5 py-2.5 text-[15px]"><span className="font-semibold">{formatClock(i.minute * 60)}</span><span className="text-soft">about {formatDistance(i.km, units)}{i.carbs ? `, ${i.carbs} g` : ""}</span></li>)}</ol>
          {fuel.carbsPerHour != null && <p className="mt-3 text-[15px] text-soft">That averages about {fuel.carbsPerHour} g of carbohydrate an hour. General guidance for events over 2.5 hours is up to 90 g an hour, built up gradually in training. A sports dietitian can tailor this to you.</p>}</div>}
        <div className="mt-6 grid gap-5"><Field label="Fuelling notes" optional error={err.fuel_strategy}>{(a) => <Textarea {...a} value={v.fuel_strategy} onChange={(e) => set("fuel_strategy", e.target.value)} />}</Field>
          <Field label="Drinks and aid stations" optional hint="Check where the stations are and what they serve on the official race website." error={err.hydration_notes}>{(a) => <Textarea {...a} value={v.hydration_notes} onChange={(e) => set("hydration_notes", e.target.value)} />}</Field></div>
        <Notice className="mt-5">Drink to thirst and take small amounts regularly. Drinking far more than you need can be dangerous, just as drinking too little can.</Notice>
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-2"><Checklist title="Kit" items={v.kit_checklist} onChange={(x) => set("kit_checklist", x)} /><Checklist title="Preparation" items={v.prep_checklist} onChange={(x) => set("prep_checklist", x)} /></div>
      <Card><h2 className="mb-5 title text-xl">Travel and notes</h2><div className="grid gap-5"><Field label="Travel, start area and bag drop" optional error={err.travel_notes}>{(a) => <Textarea {...a} value={v.travel_notes} onChange={(e) => set("travel_notes", e.target.value)} />}</Field><Field label="Race notes" optional hint="Your cues, who is supporting you, where to meet." error={err.race_notes}>{(a) => <Textarea {...a} value={v.race_notes} onChange={(e) => set("race_notes", e.target.value)} />}</Field></div></Card>
      {save.result && !save.result.ok && <FormMessage result={save.result} />}
      <div className="sticky bottom-16 z-20 -mx-4 flex items-center justify-between gap-4 border-t bg-bg px-4 py-3 sm:mx-0 sm:px-0 lg:bottom-0"><p className="text-sm text-soft" role="status">{dirty ? "You have unsaved changes." : "All changes saved."}</p><Button type="submit" loading={save.pending} disabled={!dirty}>Save race plan</Button></div>
    </form>
  );
}
