import Link from "next/link";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export const Section = ({ children, className, id }: { children: ReactNode; className?: string; id?: string }) => <section id={id} className={cn("wrap-page py-20 sm:py-32", className)}>{children}</section>;
export const Heading = ({ title, children, className }: { title: ReactNode; children?: ReactNode; className?: string }) => <div className={cn("max-w-5xl", className)}><h2 className="display text-[clamp(36px,6vw,84px)]">{title}</h2>{children && <div className="mt-6 max-w-xl text-lg text-soft">{children}</div>}</div>;
/** Heading beside a narrower column of content, for the supporting pages. */
export const SideHeading = ({ title, children }: { title: string; children?: ReactNode }) => <div><h2 className="display text-[clamp(30px,3.6vw,52px)]">{title}</h2>{children && <div className="mt-5 max-w-md text-lg text-soft">{children}</div>}</div>;
export const PageIntro = ({ title, children }: { title: string; children: ReactNode }) => <div className="wrap-page pt-16 pb-6 sm:pt-28"><h1 className="display max-w-6xl text-[clamp(42px,8vw,120px)]">{title}</h1><div className="mt-8 max-w-xl text-lg text-soft sm:text-xl">{children}</div></div>;
export const FinalCta = () => (
  <section className="field-brand"><div className="wrap-page py-20 sm:py-32"><h2 className="display text-[clamp(38px,7.3vw,112px)]">One runner.<br />One goal.<br />One personalised plan.</h2>
    <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-4"><Button size="lg" asChild><Link href="/signup">Build my marathon plan</Link></Button><p className="text-lg">Free to start. No card needed.</p></div></div></section>
);
export interface Faq { q: string; a: string }
export const FAQS: Faq[] = [
  { q: "Do I need a running watch?", a: "No. You can log runs by hand, or import FIT, TCX and GPX files, which many watches and apps can export. A watch adds detail, but your plan works without one." },
  { q: "Is it suitable for my first marathon?", a: "Yes, if you can already run regularly. Your plan starts from what you do now and grows gradually. If you are not running yet, build up to three short runs a week first." },
  { q: "How is my plan created?", a: "A training engine works from your recent running, race results, available days, recovery and goal. It follows fixed training rules, such as limits on how fast your distance can grow. The AI coach explains and suggests, but it does not write your plan." },
  { q: "What if I miss a session?", a: "Carry on with the next one. Nothing is stacked on top later. If you miss several, your plan suggests a sensible way back, and you decide whether to accept it." },
  { q: "Will my plan change without me knowing?", a: "No. You see every suggested change, with the reason, before it is applied. You can always keep the plan you have." },
  { q: "Can the coach give medical advice?", a: "No. It is a training assistant. For pain, illness or a health condition, speak to a doctor or physiotherapist. The coach is an AI and is built to send you to one, but do not rely on it to spot a problem." },
  { q: "Which devices can I connect?", a: "We have built connections for Garmin, WHOOP and Polar, and each one opens once that company has approved it. The app always shows the current status. Until then, and for other watches, you can import runs from files, including a whole Garmin export at once. Strava and Apple Health are not available." },
  { q: "What happens to my health data?", a: "It is optional. We store it only if you agree, use it only to personalise your training, and never sell it. If you also turn on the AI coach, it can use it to answer you. You can export or delete everything yourself in Settings." },
  { q: "Can I cancel at any time?", a: "Yes. In the first 14 days you can cancel the contract online for a full refund. After that, you can stop the renewal whenever you like. You keep access until the end of the period you paid for, then move to the Free plan with your history intact." },
  { q: "How accurate is the marathon prediction?", a: "It is an estimate based on your race results and recent training, shown as a range with a confidence level. Weather, course, pacing and fuelling all affect the day." },
];
export const FaqList = ({ items }: { items: Faq[] }) => <div className="divide-y border-y">{items.map((f) => <details key={f.q} className="group"><summary className="flex min-h-16 list-none items-center justify-between gap-6 py-4 title text-lg sm:text-xl [&::-webkit-details-marker]:hidden">{f.q}<span aria-hidden className="text-2xl font-normal text-soft transition-transform group-open:rotate-45">+</span></summary><p className="max-w-prose pb-6 text-soft">{f.a}</p></details>)}</div>;
