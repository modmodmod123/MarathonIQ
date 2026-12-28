import { cn } from "@/lib/cn";
/** Small single-series bar chart in plain HTML. The last bar is the current period. */
export function MiniBars({ data, empty }: { data: { label: string; tick: string; value: number; text: string }[]; empty: string }) {
  const max = Math.max(...data.map((d) => d.value));
  if (!(max > 0)) return <p className="grid h-40 place-items-center bg-surface px-6 text-center text-[15px] text-soft">{empty}</p>;
  return (
    <ol className="flex h-56 gap-1 sm:h-72 sm:gap-2">
      {data.map((d, n) => (
        <li key={d.label} className="flex min-w-0 flex-1 flex-col" aria-label={`${d.label}: ${d.text}`}>
          <div className="flex flex-1 flex-col justify-end"><span className="figure mb-2 text-center text-xl sm:text-3xl max-sm:[li:nth-child(odd)_&]:invisible" aria-hidden>{d.value ? d.text.split(" ")[0] : ""}</span><span className={cn("w-full", n === data.length - 1 ? "bg-glow" : "bg-deep")} style={{ height: `${(d.value / max) * 78}%`, minHeight: d.value ? 2 : 0 }} /></div>
          <span className="pt-2 text-center text-[13px] whitespace-nowrap text-soft max-sm:[li:nth-child(odd)_&]:invisible" aria-hidden>{d.tick}</span>
        </li>
      ))}
    </ol>
  );
}
