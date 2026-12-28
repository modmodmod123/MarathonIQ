"use client";
import { Bell, CalendarDays, ChartNoAxesColumn, CircleUserRound, CreditCard, Flag, GraduationCap, HeartPulse, House, LogOut, Menu as MenuIcon, MessageSquareText, Route, Settings, SlidersHorizontal, ShieldCheck, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/overlay";
import { Wordmark } from "@/components/ui/surface";
import { cn } from "@/lib/cn";

type Item = { href: string; label: string; icon: LucideIcon };
const MAIN: Item[] = [
  { href: "/app/dashboard", label: "Dashboard", icon: House }, { href: "/app/calendar", label: "Calendar", icon: CalendarDays }, { href: "/app/training-plan", label: "Training plan", icon: Route },
  { href: "/app/progress", label: "Progress", icon: ChartNoAxesColumn }, { href: "/app/recovery", label: "Recovery", icon: HeartPulse }, { href: "/app/coach", label: "Coach", icon: MessageSquareText },
  { href: "/app/race-day", label: "Race day", icon: Flag }, { href: "/app/academy", label: "Academy", icon: GraduationCap },
];
const ACCOUNT: Item[] = [
  { href: "/app/profile", label: "Profile and goal", icon: CircleUserRound }, { href: "/app/fitness", label: "Fitness data", icon: SlidersHorizontal },
  { href: "/app/subscription", label: "Subscription", icon: CreditCard }, { href: "/app/settings", label: "Settings", icon: Settings },
];
const BOTTOM = [MAIN[0], MAIN[1], MAIN[3], MAIN[5]];
const useActive = () => { const path = usePathname(); return (href: string) => path === href || path.startsWith(`${href}/`) || (href === "/app/calendar" && path.startsWith("/app/workout")); };

export function Sidebar({ isAdmin }: { isAdmin: boolean }) {
  const active = useActive();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r bg-surface px-3 py-5 lg:flex print:hidden">
      <Link href="/app/dashboard" className="px-3" aria-label="Marathon IQ dashboard"><Wordmark /></Link>
      <nav aria-label="Main" className="mt-8 flex-1 overflow-y-auto">
        {[MAIN, ACCOUNT].map((group, g) => (
          <ul key={g} className={cn("space-y-0.5", g && "mt-6 border-t pt-6")}>
            {group.map(({ href, label, icon: Icon }) => (
              <li key={href}><Link href={href} aria-current={active(href) ? "page" : undefined} className={cn("flex h-10 items-center gap-3 rounded-md px-3 text-[15px] font-medium transition-colors", active(href) ? "bg-elevated text-ink [&_svg]:text-lime" : "text-soft hover:bg-card hover:text-ink")}><Icon className="size-[18px]" aria-hidden />{label}</Link></li>
            ))}
            {g === 1 && isAdmin && <li><Link href="/admin" className="flex h-10 items-center gap-3 rounded-md px-3 text-[15px] font-medium text-soft hover:bg-card hover:text-ink"><ShieldCheck className="size-[18px]" aria-hidden />Admin</Link></li>}
          </ul>
        ))}
      </nav>
      <form action="/auth/signout" method="post"><Button type="submit" variant="ghost" size="sm" className="w-full justify-start gap-3 px-3"><LogOut />Log out</Button></form>
    </aside>
  );
}
export function TopBar({ name, email, unread, children }: { name: string; email: string; unread: number; children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b bg-bg px-4 sm:px-8 print:hidden">
      <Link href="/app/dashboard" className="lg:hidden" aria-label="Marathon IQ dashboard"><Wordmark /></Link>
      <div className="hidden min-w-0 lg:block">{children}</div>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" asChild><Link href="/app/dashboard?notifications=1#notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative"><Bell />{unread > 0 && <span className="num absolute top-1.5 right-1.5 grid min-w-4.5 place-items-center rounded-full bg-lime px-1 text-[11px] leading-[18px] font-bold text-bg" aria-hidden>{unread > 9 ? "9+" : unread}</span>}</Link></Button>
        <Menu>
          <MenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Account menu"><span className="grid size-8 place-items-center rounded-full bg-elevated text-sm font-semibold text-ink">{name[0]?.toUpperCase()}</span></Button></MenuTrigger>
          <MenuContent>
            <MenuLabel><span className="block font-medium text-ink">{name}</span><span className="block max-w-60 truncate">{email}</span></MenuLabel><MenuSeparator />
            {ACCOUNT.map(({ href, label, icon: Icon }) => <MenuItem key={href} asChild><Link href={href}><Icon aria-hidden />{label}</Link></MenuItem>)}
            <MenuSeparator /><SignOutItem />
          </MenuContent>
        </Menu>
      </div>
    </header>
  );
}
const SignOutItem = () => <form action="/auth/signout" method="post"><MenuItem asChild onSelect={(e) => e.preventDefault()}><button type="submit" className="w-full"><LogOut aria-hidden />Log out</button></MenuItem></form>;

export function BottomNav() {
  const active = useActive(), more = [...MAIN, ...ACCOUNT].filter((i) => !BOTTOM.includes(i));
  const cell = "flex h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium";
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
      {BOTTOM.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={cn(cell, active(href) ? "text-ink [&_svg]:text-lime" : "text-soft")}><Icon className="size-5" aria-hidden />{label}</Link>)}
      <Menu>
        <MenuTrigger className={cn(cell, more.some((i) => active(i.href)) ? "text-ink [&_svg]:text-lime" : "text-soft")}><MenuIcon className="size-5" aria-hidden />More</MenuTrigger>
        <MenuContent side="top">{more.map(({ href, label, icon: Icon }) => <MenuItem key={href} asChild><Link href={href}><Icon aria-hidden />{label}</Link></MenuItem>)}</MenuContent>
      </Menu>
    </nav>
  );
}
