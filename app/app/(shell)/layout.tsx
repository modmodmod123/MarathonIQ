import { GuestBar } from "@/components/auth/guest";
import { BottomNav, Sidebar, TopBar } from "@/components/app/nav";
import { requireOnboarded } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { must } from "@/lib/services/profile";

export default async function ShellLayout({ children }: { children: React.ReactNode }) {
  const { db, user, profile, today } = await requireOnboarded();
  const [unread, isAdmin] = await Promise.all([
    db.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
    must(db.rpc("is_admin")),
  ]);
  return (
    <div className="flex min-h-dvh">
      <Sidebar />
      <div className="min-w-0 flex-1">
        <TopBar name={profile.first_name} email={user.email} guest={user.guest} unread={unread.count ?? 0} isAdmin={Boolean(isAdmin)}>{formatDate(today, "weekday")}</TopBar>
        {user.guest && <GuestBar />}
        {profile.is_demo && <p role="note" className="border-b border-warning/40 bg-warning/10 px-4 py-2 text-center text-sm">Demo account. Everything shown here is sample data.</p>}
        <main id="main" className="mx-auto w-full max-w-[1280px] px-4 pt-6 pb-32 sm:px-8 sm:pt-8 lg:pb-24">{children}</main>
      </div>
      <BottomNav />
    </div>
  );
}
