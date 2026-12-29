import type { Metadata } from "next";
import Link from "next/link";
import { KeepPlanForm } from "@/components/auth/guest";
import { Button } from "@/components/ui/button";
import { Notice, PageHeader } from "@/components/ui/surface";
import { requireOnboarded } from "@/lib/auth";
export const metadata: Metadata = { title: "Keep your plan" };
export default async function Page({ searchParams }: PageProps<"/app/save-plan">) {
  const { user, profile, db } = await requireOnboarded(), { why } = await searchParams;
  if (!user.guest) { // The page refreshes to this once the account is made.
    const confirmed = Boolean((await db.auth.getUser()).data.user?.email_confirmed_at);
    return <div className="max-w-xl"><PageHeader title="Your plan is safe" /><Notice tone="success" role="status" title="Your plan is saved to your account" action={<Button asChild><Link href="/app/dashboard">Back to my plan</Link></Button>}>{confirmed ? `From now on, log in with ${user.email} on any device.` : `We sent a confirmation link to ${user.email}. Open it before you next log in.`}</Notice></div>;
  }
  return <div className="max-w-xl"><PageHeader title="Keep your plan" /><p className="mb-8 text-soft">{why === "account" ? "You need an account for that. " : ""}Create an account to open your plan on any device. Everything you entered stays.</p><KeepPlanForm name={profile.first_name === "Guest" ? "" : profile.first_name} /></div>;
}
