import type { Metadata } from "next";
import { FinalCta, Heading, PageIntro, Section } from "@/components/site/parts";

export const metadata: Metadata = { title: "How it works", description: "From a short questionnaire to a marathon plan that adapts as you train.", alternates: { canonical: "/how-it-works" } };
const STEPS = [
  ["Tell us about your running", "Ten short steps cover your recent running, race results, week, recovery and goal. Most take under a minute. Leave out anything you do not know."],
  ["We check what is realistic", "The engine compares your base with the weeks you have. If time is short, or a target is ahead of your current fitness, it says so and tells you what it did about it."],
  ["Your plan is built", "Every session gets a date, purpose, distance, effort and instructions. Weeks move from base building to marathon-specific work, peak and taper."],
  ["You train and log", "Open today's session, run it, and record how it went. Log by hand, import a file, or connect a supported device."],
  ["The plan responds", "When your training or check-ins show a pattern, you get a suggestion with the reason and the exact changes. You decide."],
] as const;
const RULES = ["Weekly distance grows in measured steps, with lighter weeks built in", "Hard sessions are never on back-to-back days", "Training happens only on the days you choose", "Long runs are limited by time as well as distance", "Hard sessions wait if you report an injury", "The last weeks always taper before the race"];
const LEVELS = [["On track", "No change. Most weeks look like this."], ["Minor adjustment", "Ease or shorten one or two sessions, or move a long run."], ["Recovery", "Several days of low readiness bring a lighter stretch."], ["Schedule adjustment", "After a longer gap, you come back in smaller steps."], ["Pause", "Pain that changes how you run, or a warning sign, stops the plan and points you to professional help."]] as const;
export default function Page() {
  return (
    <>
      <PageIntro title="How your plan gets made">There is no secret formula. There is a set of training principles, applied carefully to what you tell us.</PageIntro>
      <Section><ol className="divide-y border-y">{STEPS.map(([t, d], n) => <li key={t} className="grid gap-2 py-8 sm:grid-cols-[80px_1fr_1.4fr] sm:gap-8"><span className="num text-4xl font-bold tracking-tighter text-lime">{n + 1}</span><h2 className="text-2xl font-semibold tracking-tight">{t}</h2><p className="text-lg text-soft">{d}</p></li>)}</ol></Section>
      <div className="border-y bg-surface"><Section className="grid gap-12 lg:grid-cols-2"><Heading title="Rules every plan must pass">Before a plan or a change is saved, the server checks it against these rules. If it fails, it is not saved. This applies to the AI coach too.</Heading><ul className="divide-y border-y">{RULES.map((r) => <li key={r} className="py-4 text-lg">{r}</li>)}</ul></Section></div>
      <Section className="grid gap-12 lg:grid-cols-2"><Heading title="Five levels of response">One poor night changes nothing. The plan looks for patterns, and uses the smallest change that makes sense.</Heading><ol className="divide-y border-y">{LEVELS.map(([t, d]) => <li key={t} className="py-4"><h3 className="text-lg font-medium">{t}</h3><p className="text-soft">{d}</p></li>)}</ol></Section>
      <div className="border-y bg-surface"><Section className="grid gap-12 lg:grid-cols-2"><Heading title="What we do not know, we say" /><div className="space-y-4 text-lg text-soft"><p>Training paces, predictions and readiness are estimates, and they are labelled that way. Each one shows what it is based on.</p><p>If you have no recent race, your sessions use effort. If your watch did not record heart rate, there is no heart-rate chart. We do not fill gaps with guesses.</p></div></Section></div>
      <FinalCta />
    </>
  );
}
