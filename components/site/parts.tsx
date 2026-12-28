import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export const Section = ({ children, className, id }: { children: ReactNode; className?: string; id?: string }) => <section id={id} className={cn("wrap-page py-16 sm:py-24", className)}>{children}</section>;
export const Heading = ({ title, children, className }: { title: string; children?: ReactNode; className?: string }) => <div className={cn("max-w-2xl", className)}><h2 className="text-3xl font-bold tracking-tight sm:text-[42px] sm:leading-[1.1]">{title}</h2>{children && <div className="mt-4 text-lg text-soft">{children}</div>}</div>;
export const PageIntro = ({ title, children }: { title: string; children: ReactNode }) => <div className="wrap-page pt-16 pb-6 sm:pt-24"><div className="max-w-3xl"><h1 className="text-4xl font-bold tracking-tight sm:text-6xl sm:leading-[1.05]">{title}</h1><div className="mt-5 max-w-2xl text-lg text-soft">{children}</div></div></div>;
export const FinalCta = () => (
  <section className="bg-lime text-bg"><div className="wrap-page flex flex-col items-start justify-between gap-8 py-16 sm:py-20 lg:flex-row lg:items-end"><div><h2 className="max-w-2xl text-4xl font-bold tracking-tight sm:text-5xl">One Runner. One Goal. One Personalised Plan.</h2><p className="mt-4 text-lg">Answer a few questions and see your own plan. It takes about five minutes.</p></div>
    <Button size="lg" className="bg-bg text-ink hover:bg-surface active:bg-card" asChild><Link href="/signup">Build My Marathon Plan</Link></Button></div></section>
);
export interface Faq { q: string; a: string }
export const FAQS: Faq[] = [
  { q: "Do I need a running watch?", a: "No. You can log runs by hand, or import a file from almost any watch or app. A watch adds detail, but your plan works without one." },
  { q: "Is it suitable for my first marathon?", a: "Yes, if you can already run regularly. Your plan starts from what you do now and grows gradually. If you are not running yet, build up to three short runs a week first." },
  { q: "How is my plan created?", a: "A training engine works from your recent running, race results, available days, recovery and goal. It follows fixed safety rules, such as limits on how fast your distance can grow. The AI coach explains and suggests, but it does not write your plan." },
  { q: "What if I miss a session?", a: "Carry on with the next one. Nothing is stacked on top later. If you miss several, your plan suggests a sensible way back, and you decide whether to accept it." },
  { q: "Will my plan change without me knowing?", a: "No. You see every suggested change, with the reason, before it is applied. You can always keep the plan you have." },
  { q: "Can the coach give medical advice?", a: "No. It is a training assistant. For pain, illness or a health condition, speak to a doctor or physiotherapist. The coach will tell you to when it matters." },
  { q: "Which devices can I connect?", a: "We have built connections for Garmin, WHOOP and Polar, and each one opens once that company has approved it. The app always shows the current status. Until then, and for every other watch, you can import runs from files, including a whole Garmin export at once. Strava and Apple Health are not available." },
  { q: "What happens to my health data?", a: "It is optional. We store it only if you agree, use it only to personalise your training, and never sell it. You can export or delete everything yourself in Settings." },
  { q: "Can I cancel at any time?", a: "Yes. You keep access until the end of the period you paid for, then move to the Free plan with your history intact." },
  { q: "How accurate is the marathon prediction?", a: "It is an estimate based on your race results and recent training, shown as a range with a confidence level. Weather, course, pacing and fuelling all affect the day." },
];
export const FaqList = ({ items }: { items: Faq[] }) => <div className="divide-y border-y">{items.map((f) => <details key={f.q} className="group"><summary className="flex min-h-16 list-none items-center justify-between gap-6 py-4 text-lg font-medium [&::-webkit-details-marker]:hidden">{f.q}<span aria-hidden className="text-2xl font-normal text-soft transition-transform group-open:rotate-45">+</span></summary><p className="max-w-prose pb-6 text-soft">{f.a}</p></details>)}</div>;
