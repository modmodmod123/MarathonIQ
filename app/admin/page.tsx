import { Card, Metric, PageHeader } from "@/components/ui/surface";
import { requireAdmin } from "@/lib/auth";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";

interface Stats { accounts: number; onboarded: number; plans_generated: number; weekly_active: number; monthly_active: number; retained_month: number; eligible_month: number; due_30d: number; done_30d: number; premium: number; elite: number; cancelled_30d: number; coach_users_30d: number; open_support: number; errors_7d: number; events: Record<string, number> }
const share = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");
export default async function Page() {
  await requireAdmin();
  const [stats, funnel] = await Promise.all([must(admin().rpc("admin_stats")), must(admin().rpc("admin_funnel"))]);
  const s = stats as unknown as Stats, f = funnel as unknown as { signup_visits_30d: number; accounts_30d: number; paid: number; ended_30d: number }, events = Object.entries(s.events).sort((a, b) => b[1] - a[1]);
  return (
    <><PageHeader title="Overview" description="Totals only. Individual runners' health data cannot be opened from here." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card><h2 className="mb-5 text-lg font-semibold">Runners</h2><dl className="grid grid-cols-2 gap-5 sm:grid-cols-3"><Metric label="Accounts" value={s.accounts} /><Metric label="Finished onboarding" value={s.onboarded} note={share(s.onboarded, s.accounts)} /><Metric label="Have a plan" value={s.plans_generated} /><Metric label="Active, 7 days" value={s.weekly_active} /><Metric label="Active, 30 days" value={s.monthly_active} /><Metric label="Retained after 30 days" value={share(s.retained_month, s.eligible_month)} note={`${s.retained_month} of ${s.eligible_month}`} /></dl></Card>
        <Card><h2 className="mb-5 text-lg font-semibold">Subscriptions</h2><dl className="grid grid-cols-2 gap-5 sm:grid-cols-3"><Metric label="Premium" value={s.premium} /><Metric label="Elite" value={s.elite} /><Metric label="Ended, 30 days" value={s.cancelled_30d} /><Metric label="Free to paid" value={share(f.paid, s.accounts)} note={`${f.paid} of ${s.accounts}`} /><Metric label="Churn, 30 days" value={share(f.ended_30d, f.paid + f.ended_30d)} note={`${f.ended_30d} of ${f.paid + f.ended_30d}`} /></dl></Card>
        <Card><h2 className="mb-5 text-lg font-semibold">Last 30 days</h2><dl className="grid grid-cols-2 gap-5 sm:grid-cols-3"><Metric label="Session completion" value={share(s.done_30d, s.due_30d)} note={`${s.done_30d} of ${s.due_30d}`} /><Metric label="Sign-up conversion" value={share(f.accounts_30d, f.signup_visits_30d)} note={`${f.accounts_30d} accounts, ${f.signup_visits_30d} visits`} /><Metric label="Used the coach" value={s.coach_users_30d} /><Metric label="Open support requests" value={s.open_support} /><Metric label="Errors, 7 days" value={s.errors_7d} /></dl></Card>
        <Card><h2 className="mb-3 text-lg font-semibold">Product events, 30 days</h2>{events.length ? <dl className="divide-y">{events.map(([k, n]) => <div key={k} className="flex justify-between py-2 text-[15px]"><dt className="text-soft">{k.replaceAll("_", " ")}</dt><dd className="num font-semibold">{n}</dd></div>)}</dl> : <p className="text-soft">No events yet.</p>}</Card>
      </div></>
  );
}
