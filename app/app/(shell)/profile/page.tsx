import type { Metadata } from "next";
import Link from "next/link";
import { BuildPlanButton, ReviewBanner } from "@/components/dashboard/adjustment";
import { ProfileSection } from "@/components/profile/editor";
import { summarise } from "@/components/profile/summary";
import { Notice, PageHeader } from "@/components/ui/surface";
import { requireOnboarded } from "@/lib/auth";
import { loadRunnerData, toForm } from "@/lib/services/profile";
import { loadPlan } from "@/lib/services/training";
import { STEPS } from "@/lib/validation/profile";

export const metadata: Metadata = { title: "Profile and goal" };
export default async function Page({ searchParams }: PageProps<"/app/profile">) {
  const runner = await requireOnboarded(), { tab } = await searchParams, [data, plan] = await Promise.all([loadRunnerData(runner), loadPlan(runner)]);
  const forms = toForm(data, runner.units), lines = summarise(data, runner.units), order = ["goal", "availability", "background", "recovery", "personal"] as const;
  return (
    <div className="space-y-12">
      <PageHeader title="Profile and goal" description={<>Everything your plan is built from. Heart rate and other measurements are under <Link href="/app/fitness" className="text-ink underline underline-offset-4">Fitness data</Link>.</>} />
      {plan?.needs_review && plan.status === "active" && <ReviewBanner reason={plan.review_reason ?? "Your profile has changed."} />}
      {!plan && data.goal && data.goal.race_date > runner.today && <Notice title={`Ready to train for ${data.goal.race_name}?`} action={<BuildPlanButton />}>We will build a new plan from your current profile and recent training.</Notice>}
      {order.map((name) => { const s = STEPS.find((x) => x.name === name)!; return <ProfileSection key={`${name}-${tab === name}`} step={name} title={s.title} intro={s.intro} defaults={forms[name]} lines={lines[name]} units={runner.units} today={runner.today} healthConsent={data.healthConsent} open={tab === name} />; })}
    </div>
  );
}
