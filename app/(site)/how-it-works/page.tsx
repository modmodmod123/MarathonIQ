import type { Metadata } from "next";
import { FinalCta, PageIntro, Section, SideHeading } from "@/components/site/parts";
import { PROFILE_METRICS } from "@/lib/metrics";

export const metadata: Metadata = { title: "How it works", description: "From a short questionnaire to a marathon plan that adapts as you train.", alternates: { canonical: "/how-it-works" } };
const STEPS = [
  ["Tell us about your running", "Four short screens cover your race, your running, your week and your safety. Add race results, heart rate and more later, whenever you like."],
  ["We check what is realistic", "The engine compares your base with the weeks you have. If time is short, or a target is ahead of your current fitness, it says so and tells you what it did about it."],
  ["Your plan is built", "Every session gets a date, purpose, distance, effort and instructions. Weeks move from base building to marathon-specific work, peak and taper."],
  ["You train and log", "Open today's session, run it, and record how it went. Log by hand, import a file, or connect a supported device."],
  ["The plan responds", "When your training or check-ins show a pattern, you get a suggestion with the reason and the exact changes. You decide."],
] as const;
const RULES = ["Weekly distance grows in measured steps, with lighter weeks built in", "Hard sessions are never on back-to-back days", "Training happens only on the days you choose", "Long runs are limited by time as well as distance", "Hard sessions wait if you report an injury", "The last weeks always taper before the race"];
const LEVELS = [["On track", "No change. Most weeks look like this."], ["Minor adjustment", "Ease or shorten one or two sessions, or move a long run."], ["Recovery", "Several days of low readiness bring a lighter stretch."], ["Schedule adjustment", "After a longer gap, you come back in smaller steps."], ["Pause", "Pain that changes how you run, or a warning sign, brings advice to pause the plan and see a professional."]] as const;
const ROLES = [["major", "Shape your plan most"], ["support", "Refine it"]] as const;
export default function Page() {
  return (
    <>
      <PageIntro title="How your plan gets made">There is no secret formula. There is a set of training principles, applied carefully to what you tell us.</PageIntro>
      <Section><ol className="divide-y border-y">{STEPS.map(([t, d], n) => <li key={t} className="grid gap-2 py-10 sm:grid-cols-[120px_1fr_1.2fr] sm:gap-10 sm:py-14"><span className="figure text-8xl text-brand sm:text-9xl">{n + 1}</span><h2 className="title text-2xl sm:text-4xl">{t}</h2><p className="text-lg text-soft">{d}</p></li>)}</ol></Section>
      <div className="field-light"><Section className="grid gap-12 lg:grid-cols-2"><SideHeading title="Rules every plan must pass">Before a plan or a change is saved, the server checks it against these rules. If it fails, it is not saved. This applies to the AI coach too.</SideHeading><ul className="divide-y border-y">{RULES.map((r) => <li key={r} className="py-4 text-lg">{r}</li>)}</ul></Section></div>
      <Section className="grid gap-12 lg:grid-cols-2"><SideHeading title="Five levels of response">One poor night changes nothing. The plan looks for patterns, and uses the smallest change that makes sense.</SideHeading><ol className="divide-y border-y">{LEVELS.map(([t, d]) => <li key={t} className="py-4"><h3 className="title text-xl">{t}</h3><p className="text-soft">{d}</p></li>)}</ol></Section>
      <div className="field-light"><Section className="grid gap-12 lg:grid-cols-[1fr_1.5fr]"><SideHeading title="What we ask, and what each answer does">You do not need them all, and setup asks only for the essentials. Seven make most of the difference. What you do not know stays blank, and we never make up a number.</SideHeading>
        <div className="space-y-12">{ROLES.map(([role, title]) => <div key={role}><h3 className="title border-b border-ink pb-3 text-xl">{title}</h3><dl className="grid grid-cols-2 gap-x-5 sm:gap-x-10">{PROFILE_METRICS.filter((m) => m.role === role).map((m) => <div key={m.name} className="border-b py-3"><dt className="font-semibold">{m.name}</dt><dd className="text-sm text-soft">{m.use}</dd></div>)}</dl></div>)}</div></Section></div>
      <div><Section className="grid gap-12 lg:grid-cols-2"><SideHeading title="What we do not know, we say" /><div className="space-y-4 text-lg text-soft"><p>Training paces, predictions and readiness are estimates, and they are labelled that way. Each one shows what it is based on.</p><p>If you have no recent race, your sessions use effort. If your watch did not record heart rate, there is no heart-rate chart. We do not fill gaps with guesses.</p></div></Section></div>
      <FinalCta />
    </>
  );
}
