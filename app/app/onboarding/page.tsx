import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Setup } from "@/components/profile/onboarding";
import { Wordmark } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import { requireRunner } from "@/lib/auth";
import { loadRunnerData, toForm } from "@/lib/services/profile";

export const metadata: Metadata = { title: "Build your plan" };
export default async function Page({ searchParams }: PageProps<"/app/onboarding">) {
  const runner = await requireRunner(), { profile, units, today, user } = runner;
  if (profile.onboarding_completed) redirect("/app/dashboard");
  const data = await loadRunnerData(runner), forms = toForm(data, units);
  // The saved answers decide where to continue, so someone who left half-way never answers twice.
  const open = !data.goal ? 1 : !data.background?.experience_level ? 2 : !data.availability ? 3 : 4, asked = Number((await searchParams).step);
  const step = Number.isInteger(asked) && asked >= 1 ? Math.min(asked, open) : open;
  // A common week to start from, shown on screen for the runner to change.
  const availability = data.availability ? forms.availability : { ...forms.availability, available_days: [1, 3, 5, 6], long_run_day: 6, session_minutes: "60", long_run_minutes: "180" };
  return (
    <div className="mx-auto min-h-dvh w-full max-w-3xl px-4 pb-16 sm:px-6">
      <header className="flex h-20 items-center justify-between"><Link href="/" aria-label="Marathon IQ home"><Wordmark /></Link>
        {/* Signing out would lose a guest's plan for good, and their answers are saved in this browser anyway. */}
        {!user.guest && <form action="/auth/signout" method="post"><Button type="submit" variant="ghost" size="sm">Save and exit</Button></form>}</header>
      <main id="main">
        <Setup key={step} step={step} units={units} today={today} forms={{
          goal: forms.goal, background: forms.background, availability,
          safety: { date_of_birth: forms.personal.date_of_birth, health_consent: data.healthConsent, current_limitation: data.background?.current_limitation ?? "", has_injury_history: forms.recovery.has_injury_history },
        }} />
      </main>
    </div>
  );
}
