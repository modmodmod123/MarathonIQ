"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { changeWorkout, getMoveOptions } from "@/actions/training";
import { Button } from "@/components/ui/button";
import { Choices, FormMessage } from "@/components/ui/form";
import { Dialog } from "@/components/ui/overlay";
import { Skeleton } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { formatDate } from "@/lib/format";
import type { Change } from "@/lib/training/adapt";

type Props = { workoutId: string; open: boolean; onOpenChange: (o: boolean) => void };
export function MoveDialog({ workoutId, open, onOpenChange }: Props) {
  const router = useRouter(), [date, setDate] = useState<string>();
  const load = useAction(getMoveOptions, { quiet: true }), move = useAction(changeWorkout, { onSuccess: () => { onOpenChange(false); router.refresh(); } });
  const { run } = load;
  useEffect(() => { if (open) { setDate(undefined); run(workoutId); } }, [open, workoutId, run]);
  const options = load.result?.ok ? load.result.data : undefined;
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Move this session" description="These are the days that keep your hard sessions apart and your week balanced. The two sessions swap places.">
      {load.pending || !load.result ? <div className="space-y-2" aria-label="Loading available days" role="status"><Skeleton className="h-14 bg-elevated" /><Skeleton className="h-14 bg-elevated" /></div>
        : !load.result.ok ? <FormMessage result={load.result} />
        : !options?.length ? <p className="text-soft">There is no day nearby that works without putting hard sessions too close together. You could make this session easier instead, or skip it.</p>
        : <Choices legend="Move to" name="date" columns={1} value={date} onChange={setDate} options={options.map((o) => ({ value: o.date, label: formatDate(o.date, "weekday"), hint: `Swaps with: ${o.swapsWith}` }))} />}
      {move.result && !move.result.ok && <div className="mt-4"><FormMessage result={move.result} /></div>}
      <div className="mt-6 flex justify-end gap-2"><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={!date} loading={move.pending} onClick={() => move.run({ type: "move", workoutId, toDate: date })}>Move session</Button></div>
    </Dialog>
  );
}
const ADJUST = {
  shorter: { label: "Make it 25% shorter", hint: "Same session, less of it", change: { type: "scale", factor: 0.75 } }, half: { label: "Halve it", hint: "Useful when time is tight", change: { type: "scale", factor: 0.5 } },
  easy: { label: "Make it an easy run", hint: "Takes out the hard work", change: { type: "make_easy" } }, rest: { label: "Take a rest day instead", hint: "The distance is not added back later", change: { type: "rest" } },
} as const;
export function AdjustDialog({ workoutId, open, onOpenChange, isRun, isEasy }: Props & { isRun: boolean; isEasy: boolean }) {
  const router = useRouter(), [pick, setPick] = useState<string>();
  const change = useAction(changeWorkout, { onSuccess: () => { onOpenChange(false); router.refresh(); } });
  const options = Object.entries(ADJUST).filter(([k]) => k === "rest" || (isRun && (k !== "easy" || !isEasy)));
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Adjust this session" description="Only this session changes. We check the result against your whole plan before saving.">
      <Choices legend="What would help?" name="adjust" columns={1} value={pick} onChange={setPick} options={options.map(([value, o]) => ({ value, label: o.label, hint: o.hint }))} />
      {change.result && !change.result.ok && <div className="mt-4"><FormMessage result={change.result} /></div>}
      <div className="mt-6 flex justify-end gap-2"><Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={!pick} loading={change.pending} onClick={() => change.run({ ...ADJUST[pick as keyof typeof ADJUST].change, workoutId } as Change)}>Save change</Button></div>
    </Dialog>
  );
}
