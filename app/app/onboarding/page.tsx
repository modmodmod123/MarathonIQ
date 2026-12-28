import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { OnboardingStep } from "@/components/profile/onboarding";
import { summarise } from "@/components/profile/summary";
import { Wordmark } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { requireRunner } from "@/lib/auth";
import { listProviders } from "@/lib/integrations/service";
import { loadRunnerData, missingData, toForm } from "@/lib/services/profile";
import { previewPlan } from "@/lib/services/training";
import { PlanError } from "@/lib/training/types";
import { formatClock, formatDistance, formatPaceRange, localiseText } from "@/lib/units";
import { formatDate } from "@/lib/format";
import { PHASE } from "@/components/training/kind";

export const metadata: Metadata = { title: "Build your plan" };
export default async function Page({ searchParams }: PageProps<"/app/onboarding">) {
  const runner = await requireRunner(), { profile, units, today, user } = runner;
  if (profile.onboarding_completed) redirect("/app/dashboard");
  const q = await searchParams, asked = Number(q.step);
  const step = Number.isInteger(asked) && asked >= 2 ? Math.min(asked, profile.onboarding_step) : profile.onboarding_step;
  const data = await loadRunnerData(runner);

  let preview: React.ComponentProps<typeof OnboardingStep>["preview"] = null;
  if (step === 10) {
    try {
      const { plan } = await previewPlan(runner), a = plan.assessment;
      preview = {
        error: null, warnings: a.warnings.map((t) => localiseText(t, units)), assumptions: a.assumptions.map((t) => localiseText(t, units)),
        facts: [
          { label: "Target marathon", value: `${data.goal!.race_name}, ${formatDate(data.goal!.race_date, "medium")}` },
          { label: "Programme", value: `${a.weeks} weeks, starting ${formatDate(plan.start_date, "short")}` },
          { label: "Training availability", value: `${data.availability!.available_days.length} days available, ${a.runsPerWeek} runs a week` },
          { label: "Goal", value: data.goal!.target_finish_seconds ? `Finish in ${formatClock(data.goal!.target_finish_seconds)}` : { finish: "Finish comfortably", improve: "Improve on last time", personal_best: "Run a personal best", target_time: "Hit a target time" }[data.goal!.goal_type]! },
          { label: "Weekly distance", value: `${formatDistance(a.startingWeeklyKm, units, 0)} to ${formatDistance(a.peakWeeklyKm, units, 0)}` },
          { label: "Longest run", value: formatDistance(a.longestRunKm, units) },
          { label: "Easy pace, estimated", value: formatPaceRange(a.paces.zones.easy?.min ?? null, a.paces.zones.easy?.max ?? null, units) ?? "Guided by effort" },
          { label: "Current marathon estimate", value: a.prediction ? `${formatClock(a.prediction.low)} to ${formatClock(a.prediction.high)}` : "Needs a recent race result" },
        ],
        phases: a.phases.map((p) => ({ label: PHASE[p.phase].label, weeks: p.weeks })),
      };
    } catch (e) {
      if (!(e instanceof PlanError)) throw e;
      preview = { error: e.message, section: ({ goal: 7, availability: 6, background: 3, health: 5, invalid: 3 } as const)[e.code], facts: [], warnings: [], assumptions: [], phases: [] };
    }
  }
  return (
    <div className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-16 sm:px-6">
      <header className="flex h-20 items-center justify-between"><Link href="/" aria-label="Marathon IQ home"><Wordmark /></Link>
        <form action="/auth/signout" method="post"><Button type="submit" variant="ghost" size="sm">Save and exit</Button></form></header>
      <main id="main">
        <OnboardingStep key={step} step={step} reached={profile.onboarding_step} forms={toForm(data, units)} units={units} today={today} healthConsent={data.healthConsent}
          providers={step === 8 ? await listProviders(user.id) : []} summary={step === 9 ? summarise(data, units) : null} missing={step === 9 ? missingData(data) : []} preview={preview} integration={typeof q.integration === "string" ? q.integration : null} />
      </main>
    </div>
  );
}
