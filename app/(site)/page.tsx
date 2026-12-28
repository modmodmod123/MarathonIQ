import { ArrowRight, Check, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Plans } from "@/components/billing/plans";
import { DashboardPreview } from "@/components/site/hero-preview";
import { FAQS, FaqList, FinalCta, Heading, Section } from "@/components/site/parts";
import { PlanCompare } from "@/components/site/plan-compare";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/surface";
import { CATEGORIES } from "@/lib/academy";
import { examplePlans } from "@/lib/example";
import { TWENTY } from "@/lib/metrics";
import { loadProducts } from "@/lib/services/products";
import { formatDistance } from "@/lib/units";

export const metadata: Metadata = { alternates: { canonical: "/" } };
const GENERIC = ["Everyone starts at the same distance, whatever they ran last month", "Fixed days that ignore your work and family", "Paces copied from a goal time, not from your fitness", "Miss a week and the plan carries on without you"];
const PERSONAL = ["Starts from the running you do now", "Uses only the days and minutes you have", "Paces from your own races, or effort when there are none", "Suggests a sensible way back, and asks before it changes anything"];
const ROLES = [["major", "Shape your plan most"], ["support", "Refine it"], ["context", "Add background"]] as const;

export default async function Page({ searchParams }: PageProps<"/">) {
  const [products, { deleted }] = await Promise.all([loadProducts(), searchParams]), examples = examplePlans(), hero = examples[0], n = 9;
  return (
    <>
      {deleted && <div className="wrap-page pt-6"><Notice role="status" tone="success" title="Your account has been deleted">Your data has been removed. We wish you many good miles.</Notice></div>}
      <section className="wrap-page grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.05fr_1fr] lg:gap-16">
        <div><h1 className="text-[44px] leading-[1.02] font-bold tracking-tighter sm:text-7xl lg:text-[60px] xl:text-[64px]">Your Marathon.<br />Your Body.<br /><span className="text-lime">Your Training Plan.</span></h1>
          <p className="mt-6 max-w-xl text-lg text-soft">Meet the intelligent marathon training platform that builds around you. Your fitness, running history, recovery, lifestyle and goals come together to create a training plan that evolves with you.</p>
          <div className="mt-8 flex flex-wrap gap-3"><Button size="lg" asChild><Link href="/signup">Build My Marathon Plan</Link></Button><Button size="lg" variant="secondary" asChild><Link href="/how-it-works">Explore How It Works</Link></Button></div>
          <p className="mt-4 text-sm text-soft">Free to start. No card and no watch needed.</p></div>
        <DashboardPreview weeks={hero.weeks} sessions={hero.week(n)} current={n} />
      </section>

      <div className="border-y bg-surface"><Section><Heading title="A plan off the shelf was not written for you">Most marathon plans are a table someone made for an average runner. You have a job, a history and a body of your own.</Heading>
        <div className="mt-12 grid gap-10 md:grid-cols-2 md:gap-16"><div><h3 className="font-semibold text-soft">A generic plan</h3><ul className="mt-4 divide-y">{GENERIC.map((x) => <li key={x} className="flex gap-3 py-4 text-lg text-soft"><X className="mt-1.5 size-4 shrink-0" aria-hidden />{x}</li>)}</ul></div><div><h3 className="font-semibold">Marathon IQ</h3><ul className="mt-4 divide-y">{PERSONAL.map((x) => <li key={x} className="flex gap-3 py-4 text-lg"><Check className="mt-1.5 size-4 shrink-0 text-lime" aria-hidden />{x}</li>)}</ul></div></div></Section></div>

      <Section><Heading title="Same race, three different plans" className="mb-12">Choose a runner. Each plan below is calculated by the engine that will build yours.</Heading>
        <PlanCompare items={examples.map((e) => ({ id: e.id, name: e.name, about: e.about, weeks: e.weeks, facts: [["Runs a week", String(e.assessment.runsPerWeek)], ["First week", formatDistance(e.assessment.startingWeeklyKm, "metric", 0)], ["Biggest week", formatDistance(e.assessment.peakWeeklyKm, "metric", 0)], ["Longest run", formatDistance(e.assessment.longestRunKm, "metric", 0)]] }))} /></Section>

      <div className="border-y bg-surface"><Section className="grid gap-12 lg:grid-cols-[1fr_1.5fr]"><Heading title="20 things we ask, and what each one does">You do not need them all. Seven make most of the difference. What you do not know stays blank, and we never make up a number.</Heading>
        <div className="space-y-10">{ROLES.map(([role, title]) => <div key={role}><h3 className="border-b pb-3 font-semibold">{title}</h3><dl className="grid grid-cols-2 gap-x-5 sm:gap-x-10">{TWENTY.filter((m) => m.role === role).map((m) => <div key={m.name} className="border-b py-3"><dt className={role === "major" ? "font-medium" : "text-[15px]"}>{m.name}</dt><dd className="text-sm text-soft">{m.use}</dd></div>)}</dl></div>)}</div></Section></div>

      <Section className="grid items-center gap-12 lg:grid-cols-2"><Heading title="Life happens. Your plan adjusts."><p>Log a run or a quick check-in, and the plan looks for patterns: several poor nights, sessions that keep feeling too hard, a missed long run, or steady progress.</p><p className="mt-4">It never reacts to one bad day, and it never changes anything until you say yes.</p></Heading>
        <figure><div className="rounded-lg border border-lime/40 bg-lime/6 p-6"><p className="text-sm font-medium text-lime">Minor adjustment</p><p className="mt-2 text-xl font-semibold">Move your long run</p><p className="mt-1 text-soft">You missed Saturday&apos;s long run and still have room this week. It would replace a lighter session, so your total does not go up.</p><p className="mt-4 text-sm font-medium">What would change</p><p className="mt-1 text-[15px] text-soft">Sat 13 Mar, Long run: moves to Sun 14 Mar</p><div className="mt-5 flex gap-2 text-[15px] font-semibold" aria-hidden><span className="rounded-md bg-lime px-4 py-2.5 text-bg">Apply to my plan</span><span className="px-4 py-2.5 text-soft">Keep my plan as it is</span></div></div><figcaption className="mt-3 text-sm text-soft">Example of a suggestion. Safety advice, such as pausing for pain, is included in every plan, Free too.</figcaption></figure></Section>

      <div className="border-y bg-surface"><Section><Heading title="Know what to do today, and why" className="mb-12">Open the app and your next session is there. So is your week, your recovery and how far there is to go.</Heading><DashboardPreview wide weeks={examples[1].weeks} sessions={examples[1].week(n)} current={n} /></Section></div>

      <Section className="grid items-start gap-12 lg:grid-cols-2"><Heading title="A coach that has read your plan"><p>Ask why a run is easy, how to pace a long one, or what to do in a busy week. Answers use your schedule and your logged training.</p><p className="mt-4">It can suggest a change, which has to pass the same training rules as everything else. It does not diagnose, and it will send you to a professional when that is the right call.</p></Heading>
        <figure className="space-y-4"><p className="ml-auto w-fit max-w-sm rounded-lg bg-elevated px-4 py-3">I&apos;m travelling on Thursday. What should I do about my tempo run?</p><p className="max-w-md">You have an easy run on Friday, so swapping the two keeps your hard sessions apart and your long run fresh. I have put the change below for you to check. If Friday also gets busy, skip the tempo this week. One missed session will not affect your race.</p><p className="flex w-fit items-center gap-2 rounded-md border border-lime/40 bg-lime/6 px-4 py-3 text-[15px]"><span className="font-medium">Move tempo run to Friday</span><ArrowRight className="size-4 text-lime" aria-hidden /><span className="text-soft">waiting for your yes</span></p><figcaption className="text-sm text-soft">Example conversation. The AI coach is part of Premium and Elite.</figcaption></figure></Section>

      <div className="border-y bg-surface"><Section className="grid gap-12 lg:grid-cols-[1fr_1.4fr]"><Heading title="See the work add up">Charts from the training you record, with nothing filled in for you.</Heading>
        <dl className="divide-y border-y">{[["Weekly and monthly mileage", "Whether you are building steadily or in jumps."], ["Long-run and pace progression", "How far you can go, and how fast easy has become."], ["Completion, heart rate and training load", "How the work is landing, when you record it."], ["Marathon prediction", "A range with a confidence level and the reasons behind it."]].map(([t, d]) => <div key={t} className="grid gap-1 py-5 sm:grid-cols-2 sm:gap-8"><dt className="text-lg font-medium">{t}</dt><dd className="text-soft">{d}</dd></div>)}</dl></Section></div>

      <Section className="grid gap-12 lg:grid-cols-[1fr_1.4fr]"><Heading title="Marathon Academy">Short, clear articles for the questions every marathon runner has. Four minutes each, more or less.</Heading><ul className="grid grid-cols-2 gap-x-5 sm:gap-x-10">{CATEGORIES.map((c) => <li key={c} className="border-b py-3 sm:text-lg">{c}</li>)}</ul></Section>

      <div className="border-y bg-surface"><Section id="pricing"><Heading title="Start free. Upgrade when you want more." className="mb-10" /><Plans products={products} open={false} /></Section></div>
      <Section className="grid gap-12 lg:grid-cols-[1fr_1.6fr]"><Heading title="Questions runners ask"><Link href="/faq" className="text-base text-ink underline underline-offset-4">See all questions</Link></Heading><FaqList items={FAQS.slice(0, 6)} /></Section>
      <FinalCta />
    </>
  );
}
