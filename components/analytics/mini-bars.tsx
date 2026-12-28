import { cn } from "@/lib/cn";
/** Small single-series bar chart in plain HTML. The last bar is the current period. */
export function MiniBars({ data, empty }: { data: { label: string; tick: string; value: number; text: string }[]; empty: string }) {
  const max = Math.max(...data.map((d) => d.value));
  if (!(max > 0)) return <p className="grid h-40 place-items-center rounded-md border border-dashed px-6 text-center text-[15px] text-soft">{empty}</p>;
  return (
    <ol className="flex h-44 gap-1 sm:gap-2">
      {data.map((d, n) => (
        <li key={d.label} className="flex min-w-0 flex-1 flex-col" aria-label={`${d.label}: ${d.text}`}>
          <div className="flex flex-1 flex-col justify-end"><span className="num mb-1 text-center text-[13px] text-soft max-sm:[li:nth-child(odd)_&]:invisible" aria-hidden>{d.value ? d.text.split(" ")[0] : ""}</span><span className={cn("mx-auto w-full max-w-10 rounded-t-sm", n === data.length - 1 ? "bg-lime" : "bg-soft")} style={{ height: `${(d.value / max) * 78}%`, minHeight: d.value ? 2 : 0 }} /></div>
          <span className="border-t pt-1 text-center text-[13px] whitespace-nowrap text-soft max-sm:[li:nth-child(odd)_&]:invisible" aria-hidden>{d.tick}</span>
        </li>
      ))}
    </ol>
  );
}
