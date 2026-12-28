"use client";
import { Menu as MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/overlay";
import { Wordmark } from "@/components/ui/surface";
import { cn } from "@/lib/cn";

const LINKS = [["/how-it-works", "How it works"], ["/features", "Features"], ["/pricing", "Pricing"], ["/about", "About"], ["/faq", "FAQ"]] as const;
export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 border-b bg-bg"><div className="wrap-page flex h-16 items-center justify-between gap-6">
      <Link href="/" aria-label="Marathon IQ home"><Wordmark /></Link>
      <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">{LINKS.map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={cn("flex h-11 items-center rounded-md px-3 text-[15px]", path === href ? "text-ink" : "text-soft hover:text-ink")}>{label}</Link>)}</nav>
      <div className="flex items-center gap-1">
        {signedIn ? <Button size="sm" asChild><Link href="/app/dashboard">Open app</Link></Button> : <><Button variant="ghost" size="sm" asChild className="max-lg:hidden"><Link href="/login">Log in</Link></Button><Button size="sm" asChild><Link href="/signup">Get started</Link></Button></>}
        <Menu><MenuTrigger asChild><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Menu"><MenuIcon /></Button></MenuTrigger><MenuContent>{LINKS.map(([href, label]) => <MenuItem key={href} asChild><Link href={href}>{label}</Link></MenuItem>)}{!signedIn && <><MenuSeparator /><MenuItem asChild><Link href="/login">Log in</Link></MenuItem></>}</MenuContent></Menu>
      </div></div></header>
  );
}
const FOOT = [["Product", [["/how-it-works", "How it works"], ["/features", "Features"], ["/pricing", "Pricing"], ["/faq", "FAQ"]]], ["Company", [["/about", "About"], ["/contact", "Contact"]]], ["Legal", [["/privacy", "Privacy"], ["/terms", "Terms"]]]] as const;
export function SiteFooter() {
  return (
    <footer className="border-t bg-surface"><div className="wrap-page grid gap-10 py-14 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
      <div><Wordmark /><p className="mt-4 max-w-xs text-soft">Train Smarter. Run Stronger. Achieve Your Marathon.</p><p className="mt-6 max-w-sm text-sm text-soft">Marathon IQ gives general training guidance. It is not a medical service. Speak to a doctor before you start if you have a health condition.</p></div>
      {FOOT.map(([title, links]) => <nav key={title} aria-label={title}><h2 className="font-semibold">{title}</h2><ul className="mt-3">{links.map(([href, label]) => <li key={href}><Link href={href} className="inline-flex min-h-10 items-center text-[15px] text-soft hover:text-ink">{label}</Link></li>)}</ul></nav>)}
    </div></footer>
  );
}
