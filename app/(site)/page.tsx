import type { Metadata } from "next";
import Link from "next/link";
import { Plans } from "@/components/billing/plans";
import { FAQS, FaqList, FinalCta, Heading, Section, SideHeading } from "@/components/site/parts";
import { PlanCompare } from "@/components/site/plan-compare";
import { PlanHero } from "@/components/site/plan-hero";
import { SessionPanel } from "@/components/training/session-panel";
import { TargetLine } from "@/components/training/target";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/surface";
import { examplePlans } from "@/lib/example";
import { loadProducts } from "@/lib/services/products";
import { formatDistance, formatDuration } from "@/lib/units";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Page({ searchParams }: PageProps<"/">) {
  const [products, { deleted }] = await Promise.all([loadProducts(), searchParams]), examples = examplePlans(), today = examples[1].week(9).find((w) => w.workout_type === "long")!;
  return (
    <>
      {deleted && <div className="wrap-page pt-6"><Notice role="status" tone="success" title="Your account has been deleted">Your data has been removed. We wish you many good miles.</Notice></div>}
      <section className="overflow-hidden pt-8 sm:pt-12">
        <div className="wrap-page"><h1 className="display text-[clamp(44px,10vw,148px)] leading-[0.92]">Your marathon.<br />Your body.<br />Your training plan.</h1>
          <div className="mt-8 mb-12 flex flex-wrap items-center justify-between gap-x-12 gap-y-7 sm:mt-10 sm:mb-14"><p className="max-w-md text-lg text-soft">Built from your running, your week and your goal. It adapts as you train.</p>
            <div className="flex flex-wrap items-center gap-x-7 gap-y-3"><Button size="lg" asChild><Link href="/signup">Build my marathon plan</Link></Button><Button variant="link" size="bare" className="min-h-11" asChild><Link href="/how-it-works">How it works</Link></Button></div></div></div>
        <PlanHero weeks={examples[0].weeks} />
      </section>

      <div className="field-white"><Section><Heading title={<>Same race.<br />Three runners.<br />Three plans.</>} className="mb-14 sm:mb-20" />
        <PlanCompare items={examples.map((e) => ({ id: e.id, name: e.name, about: e.about, weeks: e.weeks, facts: [["Runs a week", String(e.assessment.runsPerWeek)], ["First week", formatDistance(e.assessment.startingWeeklyKm, "metric", 0)], ["Biggest week", formatDistance(e.assessment.peakWeeklyKm, "metric", 0)], ["Longest run", formatDistance(e.assessment.longestRunKm, "metric", 0)]] }))} /></Section></div>

      <Section><Heading title="Open it. Know what to run." className="mb-12 sm:mb-16" />
        <figure><SessionPanel as="h3" when="Sunday" title={today.title} distance={formatDistance(today.target_distance, "metric")} time={formatDuration(today.target_duration_seconds)} target={<TargetLine w={today} units="metric" className="mt-5 font-semibold" />} /><figcaption className="mt-3 text-sm text-soft">From the plan of the runner chasing a faster time.</figcaption></figure>
        <div className="mt-20 grid gap-x-16 gap-y-16 sm:mt-28 lg:grid-cols-2">
          <div><h3 className="display text-3xl sm:text-5xl">Life happens. Your plan adjusts.</h3><p className="mt-5 max-w-md text-lg text-soft">Miss a long run or sleep badly for a week, and it suggests a way back. Nothing changes until you say yes. Part of Premium.</p></div>
          <div><h3 className="display text-3xl sm:text-5xl">A coach that has read your plan.</h3><p className="mt-5 max-w-md text-lg text-soft">Ask why today is easy, or what to do when Thursday falls apart. The AI coach answers from your own training. Part of Premium.</p></div>
        </div></Section>

      <div className="field-white"><Section id="pricing"><Heading title="Start free." className="mb-10 sm:mb-14" /><Plans products={products} open={false} brief /><p className="mt-14"><Link href="/pricing" className="font-semibold underline underline-offset-4">Compare everything in each plan</Link></p></Section></div>
      <Section className="grid gap-12 lg:grid-cols-[1fr_1.6fr]"><SideHeading title="Questions runners ask"><Link href="/faq" className="font-semibold text-ink underline underline-offset-4">See all questions</Link></SideHeading><FaqList items={FAQS.slice(0, 4)} /></Section>
      <FinalCta />
    </>
  );
}
