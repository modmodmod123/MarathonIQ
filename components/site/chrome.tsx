"use client";
import { Menu as MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/overlay";
import { Wordmark } from "@/components/ui/surface";
import { BusinessDetails } from "@/components/site/business";
import { cn } from "@/lib/cn";
import { LEGAL } from "@/lib/legal";

const LINKS = [["/how-it-works", "How it works"], ["/features", "Features"], ["/pricing", "Pricing"]] as const;
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 bg-bg"><div className="wrap-page flex h-18 items-center justify-between gap-6">
      <Link href="/" aria-label="Marathon IQ home"><Wordmark /></Link>
      <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">{LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={cn("flex h-11 items-center rounded-md px-3 text-[15px] font-semibold", path === href ? "text-ink" : "text-soft hover:text-ink")}>{label}</Link>)}</nav>
      <div className="flex items-center gap-1">
        {signedIn ? <Button size="sm" asChild><Link href="/app/dashboard">Open app</Link></Button> : <><Button variant="ghost" size="sm" asChild className="max-lg:hidden"><Link href="/login">Log in</Link></Button><Button size="sm" asChild><Link href="/signup">Get started</Link></Button></>}
        <Menu><MenuTrigger asChild><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menu"><MenuIcon /></Button></MenuTrigger><MenuContent>{LINKS.map(([href, label]) => <MenuItem key={href} asChild><Link href={href}>{label}</Link></MenuItem>)}{!signedIn && <><MenuSeparator /><MenuItem asChild><Link href="/login">Log in</Link></MenuItem></>}</MenuContent></Menu>
      </div></div></header>
  );
}
const FOOT = [["/how-it-works", "How it works"], ["/features", "Features"], ["/pricing", "Pricing"], ["/faq", "FAQ"], ["/about", "About"], ["/contact", "Contact"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/cookies", "Cookies"], ["/accessibility", "Accessibility"]] as const;
export function SiteFooter() {
  return (
    <footer className="wrap-page py-12 sm:py-16">
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6"><Wordmark className="text-2xl" /><nav aria-label="Footer"><ul className="flex flex-wrap gap-x-6">{FOOT.map(([href, label]) => <li key={href}><Link href={href} className="inline-flex min-h-11 items-center text-[15px] text-soft hover:text-ink">{label}</Link></li>)}</ul></nav></div>
      {LEGAL.entity && <BusinessDetails className="mt-10 max-w-xl text-sm text-soft" />}
      <p className={cn("max-w-xl text-sm text-soft", LEGAL.entity ? "mt-4" : "mt-10")}>Marathon IQ gives general training guidance. It is not a medical service. Speak to a doctor before you start if you have a health condition.</p>
    </footer>
  );
}
