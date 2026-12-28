"use client";
import { MessageSquareText, Sparkles, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { generateMyPlan, keepPlan } from "@/actions/profile";
import { pausePlan, respondToAdjustment, resumePlan } from "@/actions/training";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/overlay";
import { Notice } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/cn";

export interface AdjustmentView { id: string; level: number; title: string; reason: string; source: string; lines: string[] }
const LEVEL = { 2: "Minor adjustment", 3: "Recovery recommendation", 4: "Schedule adjustment", 5: "Pause recommended" } as Record<number, string>;

/** Nothing here touches the plan until the runner presses the button. */
export function AdjustmentCard({ a, className }: { a: AdjustmentView; className?: string }) {
  const router = useRouter(), refresh = { onSuccess: () => router.refresh() };
  const answer = useAction(respondToAdjustment, refresh), pause = useAction(pausePlan, refresh);
  const urgent = a.level === 5, Icon = urgent ? TriangleAlert : a.source === "coach" ? MessageSquareText : Sparkles;
  // Inside a conversation the card stays mounted after it has been answered.
  if (answer.result?.ok || pause.result?.ok) return <p className={cn("rounded-lg border p-4 text-[15px] text-soft", className)} role="status">{(answer.result ?? pause.result)?.message}</p>;
  return (
    <section aria-label={a.title} role={urgent ? "alert" : undefined} className={cn("rounded-lg border p-5 sm:p-6", urgent ? "border-error/60 bg-error/10" : "border-lime/40 bg-lime/6", className)}>
      <p className={cn("flex items-center gap-2 text-sm font-medium", urgent ? "text-error" : "text-lime")}><Icon className="size-4" aria-hidden />{LEVEL[a.level] ?? "Suggestion"}{a.source === "coach" && " from your coach"}</p>
      <h2 className="mt-2 text-xl font-semibold">{a.title}</h2>
      <p className="mt-1 max-w-prose text-[15px] text-soft">{a.reason}</p>
      {a.lines.length > 0 && (
        <div className="mt-4"><p className="text-sm font-medium">What would change</p>
          <ul className="mt-1.5 space-y-1 text-[15px] text-soft">{a.lines.map((l) => <li key={l}>{l}</li>)}</ul></div>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        {urgent ? <Button variant="danger" loading={pause.pending} onClick={() => pause.run()}>Pause my plan</Button> : <Button loading={answer.pending} onClick={() => answer.run(a.id, true)}>Apply to my plan</Button>}
        <Button variant="ghost" disabled={answer.pending || pause.pending} onClick={() => answer.run(a.id, false)}>{urgent ? "Dismiss" : "Keep my plan as it is"}</Button>
      </div>
    </section>
  );
}
export function ReviewBanner({ reason }: { reason: string }) {
  const router = useRouter(), opts = { onSuccess: () => router.refresh() };
  const update = useAction(generateMyPlan, opts), keep = useAction(keepPlan, opts);
  return (
    <Notice title="Your plan may need an update" action={<><Button size="sm" loading={update.pending} onClick={() => update.run()}>Update my plan</Button><Button size="sm" variant="ghost" loading={keep.pending} onClick={() => keep.run()}>Keep current plan</Button></>}>
      {reason} Updating replaces future sessions only. Everything you have logged stays.
    </Notice>
  );
}
export function PausedBanner() {
  const router = useRouter(), resume = useAction(resumePlan, { onSuccess: () => router.refresh() });
  return (
    <Notice tone="warning" title="Your plan is paused" action={
      <Confirm trigger={<Button size="sm" loading={resume.pending}>Start again</Button>} title="Ready to start again?" description="If you paused because of pain or a symptom, please get clearance from a doctor or physiotherapist first. We will rebuild your plan from today, starting from your recent training." confirmLabel="Rebuild my plan" onConfirm={() => resume.run()} />}>
      Sessions are on hold and nothing counts as missed. Check that your recovery details are up to date before you start again.
    </Notice>
  );
}
/** For a runner who has a goal but no plan, for example after setting their next marathon. */
export function BuildPlanButton() {
  const router = useRouter(), build = useAction(generateMyPlan, { onSuccess: () => router.push("/app/dashboard?welcome=1") });
  return <Button loading={build.pending} onClick={() => build.run()}>Build my plan</Button>;
}
