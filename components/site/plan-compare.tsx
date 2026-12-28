"use client";
import { useState } from "react";
import { PlanShape, type ShapeWeek } from "@/components/training/plan-shape";
import { cn } from "@/lib/cn";

export interface CompareItem { id: string; name: string; about: string; weeks: ShapeWeek[]; facts: [string, string][] }
/** Same race, same date, different runner. Each shape is calculated by the real training engine. */
export function PlanCompare({ items }: { items: CompareItem[] }) {
  const [id, setId] = useState(items[0].id), it = items.find((x) => x.id === id)!, max = Math.max(...items.flatMap((x) => x.weeks.map((w) => w.km)));
  return (
    <div className="grid gap-8 lg:grid-cols-[320px_1fr] lg:gap-14">
      <div role="group" aria-label="Example runner" className="flex flex-col gap-2">{items.map((x) => <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)} className={cn("rounded-lg border p-4 text-left transition-colors", x.id === id ? "border-lime bg-lime/6" : "hover:border-muted")}><span className="font-semibold">{x.name}</span><span className="mt-1 block text-[15px] text-soft">{x.about}</span></button>)}</div>
      <div aria-live="polite"><dl className="num mb-8 grid grid-cols-2 gap-5 sm:grid-cols-4">{it.facts.map(([l, v]) => <div key={l}><dt className="text-sm text-soft">{l}</dt><dd className="mt-0.5 text-2xl font-bold tracking-tight">{v}</dd></div>)}</dl>
        <PlanShape weeks={it.weeks} units="metric" max={max} className="[&_ol]:h-52 sm:[&_ol]:h-64" caption="Each bar is a week. The solid part is the long run. All three runners have the same race date." /></div>
    </div>
  );
}
