import type { Metadata } from "next";
import Link from "next/link";
import { ImportRun } from "@/components/app/import-run";
import { IntegrationList } from "@/components/app/integrations";
import { ConsentRow, DeleteAccount, ExportCard, NotificationForm, PasswordForm, SettingsTabs, UnitsForm } from "@/components/settings/panels";
import { Button } from "@/components/ui/button";
import { Card, Metric, Notice, PageHeader } from "@/components/ui/surface";
import { requireOnboarded } from "@/lib/auth";
import { listProviders } from "@/lib/integrations/service";
import { must } from "@/lib/services/profile";

export const metadata: Metadata = { title: "Settings" };
const TABS = ["general", "notifications", "integrations", "privacy", "account"];
export default async function Page({ searchParams }: PageProps<"/app/settings">) {
  const { db, user, profile, tier } = await requireOnboarded(), q = await searchParams;
  const [prefs, consents, providers] = await Promise.all([must(db.from("notification_preferences").select("*").eq("user_id", user.id).maybeSingle()), must(db.from("user_consents").select("*").eq("user_id", user.id)), listProviders(user.id)]);
  const c = (t: string) => { const row = consents.find((x) => x.consent_type === t); return { granted: row?.granted ?? false, since: row?.updated_at ?? null }; };
  const start = typeof q.tab === "string" && TABS.includes(q.tab) ? q.tab : q.integration ? "integrations" : "general";
  return (
    <div className="max-w-3xl"><PageHeader title="Settings" />
      <SettingsTabs key={start} start={start} integration={typeof q.integration === "string" ? q.integration : null} tabs={[
        { id: "general", label: "General", content: <><UnitsForm units={profile.preferred_units as "metric"} timezone={profile.timezone} zones={Intl.supportedValuesOf("timeZone")} /><Card><h2 className="title text-xl">Training profile</h2><p className="mt-1 text-[15px] text-soft">Your goal, availability and running background are in <Link className="text-ink underline underline-offset-4" href="/app/profile">Profile and goal</Link>. Measurements are in <Link className="text-ink underline underline-offset-4" href="/app/fitness">Fitness data</Link>. After a change, we ask whether to update your plan.</p></Card></> },
        { id: "notifications", label: "Notifications", content: <NotificationForm prefs={{ upcoming_workout: prefs?.upcoming_workout ?? true, missed_workout: prefs?.missed_workout ?? true, weekly_summary: prefs?.weekly_summary ?? true, checkin_reminder: prefs?.checkin_reminder ?? true, recommendation: prefs?.recommendation ?? true, race_countdown: prefs?.race_countdown ?? true }} /> },
        { id: "integrations", label: "Integrations", content: <><Notice>Marathon IQ works fully without a connected device. You can log runs by hand or import a FIT, TCX or GPX file.</Notice><IntegrationList providers={providers} returnTo="/app/settings?tab=integrations" /><ImportRun /></> },
        { id: "privacy", label: "Privacy", content: <><Card><h2 className="mb-5 title text-xl">Your choices</h2><ul className="divide-y">
          <ConsentRow type="health_data" title="Health information" {...c("health_data")}>I agree that Marathon IQ may use my heart rate, fitness test values, sleep, check-ins, pain and injury information to personalise my training. Turning this off deletes the data.</ConsentRow>
          <ConsentRow type="ai_coach" title="AI coach" {...c("ai_coach")}>I agree that my questions and a summary of my training, including health information if that is on and data from connected devices, are sent to Anthropic so its AI can answer. Turning this off deletes my conversations.</ConsentRow>
          {!user.guest && <ConsentRow type="marketing" title="Tips and product news by email" {...c("marketing")}>Optional. Never needed to use the app.</ConsentRow>}</ul></Card><ExportCard /><p className="text-[15px] text-soft">Read the <Link className="text-ink underline underline-offset-4" href="/privacy">privacy policy</Link> for what we store and for how long, and the <Link className="text-ink underline underline-offset-4" href="/cookies">cookie policy</Link> for what is kept on your device.</p></> },
        { id: "account", label: "Account", content: user.guest ? <><Card><h2 className="title text-xl">You are using Marathon IQ as a guest</h2><p className="mt-1 mb-4 max-w-prose text-[15px] text-soft">Your plan opens only in this browser. Create an account to open it anywhere.</p><Button asChild><Link href="/app/save-plan">Create an account</Link></Button></Card><DeleteAccount paid={false} guest /></> : <><Card><dl><Metric label="Email" value={<span className="text-base font-medium break-all">{user.email}</span>} /></dl></Card><PasswordForm /><DeleteAccount paid={tier !== "free"} guest={false} /></> },
      ]} /></div>
  );
}
