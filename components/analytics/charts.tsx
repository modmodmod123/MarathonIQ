"use client";
import { useState, type ReactNode } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/surface";

export interface Point { label: string; full: string; value: number | null; text: string; note?: string; mark?: boolean }
interface Props { title: string; description: ReactNode; data: Point[]; kind: "bar" | "line"; empty: string; unit: string; format?: "clock"; invert?: boolean; minPoints?: number; max?: number }
const clock = (n: number) => { const s = Math.round(n), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = String(s % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}` : `${m}:${r}`; };

function Tip({ active, payload }: { active?: boolean; payload?: readonly { payload: Point }[] }) {
  const p = active ? payload?.[0]?.payload : null;
  if (!p || p.value == null) return null;
  return <div className="rounded-md border bg-elevated px-3 py-2 text-sm"><p className="num text-base font-semibold">{p.text}</p><p className="text-soft">{p.full}</p>{p.note && <p className="text-soft">{p.note}</p>}</div>;
}
/** One series, one axis, with a tooltip and the same numbers available as a table. */
export function Chart({ title, description, data, kind, empty, unit, format, invert, minPoints = 1, max }: Props) {
  const [table, setTable] = useState(false), known = data.filter((d) => d.value != null && (kind === "line" || d.value > 0)), ready = known.length >= minPoints;
  const fmt = (n: number) => (format === "clock" ? clock(n) : String(Math.round(n * 10) / 10));
  const axis = { stroke: "#29332E", tick: { fill: "#A7B2AC", fontSize: 13 }, tickLine: false };
  const common = { data, margin: { top: 8, right: 8, bottom: 0, left: 0 } };
  const axes = [
    <CartesianGrid key="g" vertical={false} stroke="#29332E" />, <XAxis key="x" dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={28} />,
    <YAxis key="y" {...axis} axisLine={false} width={format === "clock" ? 52 : 40} tickFormatter={fmt} reversed={invert} domain={kind === "line" ? [(m: number) => Math.floor(m * 0.97), (m: number) => Math.ceil(m * 1.03)] : [0, max ?? "auto"]} allowDecimals={false} />,
  ];
  return (
    <Card className="flex flex-col">
      <div className="mb-4 flex items-start justify-between gap-4"><div><h2 className="text-lg font-semibold">{title}</h2><p className="mt-0.5 text-sm text-soft">{description}</p></div>
        {ready && <Button variant="ghost" size="sm" className="-mt-1 -mr-2" aria-pressed={table} onClick={() => setTable(!table)} aria-label={`${table ? "Show chart" : "Show table"}: ${title}`}>{table ? "Chart" : "Table"}</Button>}</div>
      {!ready ? <p className="grid min-h-56 flex-1 place-items-center rounded-md border border-dashed px-6 text-center text-[15px] text-soft">{empty}</p> : table ? (
        <div className="max-h-64 overflow-y-auto" tabIndex={0} role="region" aria-label={`${title} table`}>
          <table className="w-full text-[15px]"><thead className="sticky top-0 bg-card text-left text-sm text-soft"><tr><th className="py-2 font-medium">Period</th><th className="py-2 text-right font-medium">{unit}</th></tr></thead>
            <tbody className="divide-y">{data.map((d) => <tr key={d.full}><td className="py-2">{d.full}{d.note && <span className="block text-sm text-soft">{d.note}</span>}</td><td className="num py-2 text-right">{d.value == null ? "–" : d.text}</td></tr>)}</tbody></table>
        </div>
      ) : (
        <div className="h-64" role="img" aria-label={`${title}. ${known.length} data points. Latest: ${known.at(-1)!.text}, ${known.at(-1)!.full}. Use the table button for all values.`}>
          <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 480, height: 256 }}>
            {kind === "bar" ? (
              <BarChart {...common} accessibilityLayer={false}>{axes}<Tooltip content={<Tip />} cursor={{ fill: "#202925" }} /><Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}>{data.map((d, n) => <Cell key={n} fill={d.mark ? "#C6FF3D" : "#7FA32E"} />)}</Bar></BarChart>
            ) : (
              <LineChart {...common} accessibilityLayer={false}>{axes}<Tooltip content={<Tip />} cursor={{ stroke: "#748078" }} /><Line dataKey="value" stroke="#C6FF3D" strokeWidth={2} dot={{ r: 4, fill: "#C6FF3D", stroke: "#171E1B", strokeWidth: 2 }} activeDot={{ r: 6 }} connectNulls isAnimationActive={false} /></LineChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}
