import { BottomNav, Sidebar, TopBar } from "@/components/app/nav";
import { requireOnboarded } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { must } from "@/lib/services/profile";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const { db, user, profile, today } = await requireOnboarded();
  const [unread, goal, isAdmin] = await Promise.all([
    db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
    must(db.from("marathon_goals").select("race_name, race_date").eq("user_id", user.id).eq("is_active", true).maybeSingle()),
    must(db.rpc("is_admin")),
  ]);
  return (
    <div className="flex min-h-dvh">
      <Sidebar isAdmin={Boolean(isAdmin)} />
      <div className="min-w-0 flex-1">
        <TopBar name={profile.first_name} email={user.email} unread={unread.count ?? 0}>
          <p className="truncate text-[15px] text-soft">{formatDate(today, "weekday")}{goal && <> <span aria-hidden>·</span> <span className="text-ink">{goal.race_name}</span></>}</p>
        </TopBar>
        {profile.is_demo && <p role="note" className="border-b border-warning/40 bg-warning/10 px-4 py-2 text-center text-sm">Demo account. Everything shown here is sample data.</p>}
        <main id="main" className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-8 sm:pt-10 lg:pb-16">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}
