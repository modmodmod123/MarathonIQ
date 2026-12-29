"use client";
import { Bell, CalendarDays, ChartNoAxesColumn, CircleUserRound, CreditCard, Flag, GraduationCap, HeartPulse, House, LogIn, LogOut, Menu as MenuIcon, MessageSquareText, Route, Settings, SlidersHorizontal, ShieldCheck, UserPlus, type LucideIcon } from "lucide-react";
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

/** Training pages only. Account pages live in the account menu, so they are not listed twice. */
export function Sidebar() {
  const active = useActive();
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-y-auto border-r px-8 py-7 lg:flex print:hidden">
      <Link href="/app/dashboard" aria-label="Marathon IQ dashboard"><Wordmark /></Link>
      <nav aria-label="Main" className="mt-14">
        <ul className="space-y-1">{MAIN.map(({ href, label }) => (
          <li key={href}><Link href={href} aria-current={active(href) ? "page" : undefined} className={cn("title relative flex h-11 items-center text-[19px] transition-colors", active(href) ? "text-ink before:absolute before:inset-y-1.5 before:-left-8 before:w-1.5 before:bg-brand" : "text-soft hover:text-ink")}>{label}</Link></li>
        ))}</ul>
      </nav>
    </aside>
  );
}
export function TopBar({ name, email, guest, unread, isAdmin, children }: { name: string; email: string; guest: boolean; unread: number; isAdmin: boolean; children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 bg-bg px-4 sm:px-8 print:hidden">
      <Link href="/app/dashboard" className="lg:hidden" aria-label="Marathon IQ dashboard"><Wordmark /></Link>
      <p className="hidden min-w-0 text-[15px] text-soft lg:block">{children}</p>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="icon" asChild><Link href="/app/dashboard?notifications=1#notifications" aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"} className="relative"><Bell />{unread > 0 && <span className="num absolute top-1.5 right-1.5 grid min-w-4.5 place-items-center rounded-full bg-brand px-1 text-[11px] leading-[18px] font-bold text-on-brand" aria-hidden>{unread > 9 ? "9+" : unread}</span>}</Link></Button>
        <Menu>
          <MenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Account menu"><span className="grid size-8 place-items-center rounded-full bg-ink text-sm font-bold text-on-brand">{name[0]?.toUpperCase()}</span></Button></MenuTrigger>
          <MenuContent>
            <MenuLabel><span className="block font-medium text-ink">{name}</span><span className="block max-w-60 truncate">{guest ? "Guest, no account yet" : email}</span></MenuLabel><MenuSeparator />
            {ACCOUNT.map(({ href, label, icon: Icon }) => <MenuItem key={href} asChild><Link href={href}><Icon aria-hidden />{label}</Link></MenuItem>)}
            {isAdmin && <MenuItem asChild><Link href="/admin"><ShieldCheck aria-hidden />Admin</Link></MenuItem>}
            <MenuSeparator />{guest ? <><MenuItem asChild><Link href="/app/save-plan"><UserPlus aria-hidden />Create an account</Link></MenuItem><MenuItem asChild><Link href="/login"><LogIn aria-hidden />Log in to another account</Link></MenuItem></> : <SignOutItem />}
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
      {BOTTOM.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={cn(cell, active(href) ? "text-ink [&_svg]:text-brand" : "text-soft")}><Icon className="size-5" aria-hidden />{label}</Link>)}
      <Menu>
        <MenuTrigger className={cn(cell, more.some((i) => active(i.href)) ? "text-ink [&_svg]:text-brand" : "text-soft")}><MenuIcon className="size-5" aria-hidden />More</MenuTrigger>
        <MenuContent side="top">{more.map(({ href, label, icon: Icon }) => <MenuItem key={href} asChild><Link href={href}><Icon aria-hidden />{label}</Link></MenuItem>)}</MenuContent>
      </Menu>
    </nav>
  );
}
