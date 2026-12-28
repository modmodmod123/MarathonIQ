"use client";
import { useState } from "react";
import { PlanShape, type ShapeWeek } from "@/components/training/plan-shape";
import { Figure } from "@/components/ui/surface";
import { cn } from "@/lib/cn";

export interface CompareItem { id: string; name: string; about: string; weeks: ShapeWeek[]; facts: [string, string][] }
/** Same race, same date, different runner. Each shape is calculated by the real training engine. */
export function PlanCompare({ items }: { items: CompareItem[] }) {
  const [id, setId] = useState(items[0].id), it = items.find((x) => x.id === id)!, max = Math.max(...items.flatMap((x) => x.weeks.map((w) => w.km)));
  return (
    <div>
      <div role="group" aria-label="Example runner" className="grid sm:grid-cols-3">{items.map((x) => <button key={x.id} type="button" aria-pressed={x.id === id} onClick={() => setId(x.id)} className={cn("title min-h-14 border-t-4 py-4 text-left text-xl transition-colors sm:text-2xl", x.id === id ? "border-ink" : "border-line text-soft hover:border-muted hover:text-ink")}>{x.name}</button>)}</div>
      <div aria-live="polite" className="mt-6 sm:mt-10">
        <p className="max-w-xl text-lg text-soft sm:min-h-14">{it.about}</p>
        <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">{it.facts.map(([l, v]) => <div key={l} className="flex flex-col-reverse justify-end gap-3"><dt className="font-semibold">{l}</dt><dd><Figure text={v} className="text-[clamp(72px,11vw,160px)]" /></dd></div>)}</dl>
        <PlanShape weeks={it.weeks} units="metric" max={max} className="mt-14 [&_ol]:h-52 sm:[&_ol]:h-72" caption="Each bar is a week. The solid part is the long run." />
      </div>
    </div>
  );
}
