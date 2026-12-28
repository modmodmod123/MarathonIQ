import type { Metadata } from "next";
import { FinalCta, PageIntro, Section } from "@/components/site/parts";
import { PROVIDERS } from "@/lib/integrations/providers";

export const metadata: Metadata = { title: "Features", description: "Personalised plans, adaptive training, an AI coach, analytics, race-day planning and the Marathon Academy.", alternates: { canonical: "/features" } };
const FEATURES = [
  ["Personalised plan", "Free: first 4 weeks", ["12 to 24 weeks, 6 months, or a 12-month pathway", "Easy runs, long runs, tempo, intervals, hills, strength and rest", "Fits your days, time and equipment", "Pace, effort and heart-rate guidance, when the data supports it"]],
  ["Calendar and workouts", "Free", ["Month, week and day views", "Clear warm-up, main set and cool-down", "Reschedule or shorten a session, with safety checks", "Log distance, time, effort and notes"]],
  ["Adaptive training", "Premium", ["Uses your results and check-ins", "Explains every suggestion", "Never adds missed distance back", "Advice to pause for pain is free for everyone"]],
  ["Recovery check-in", "Free", ["A few quick questions, all optional", "Sleep, energy, soreness, stress and pain", "A readiness estimate from your answers"]],
  ["AI coach", "Premium", ["Answers based on your own plan", "Suggests changes for you to approve", "Clear limits on health questions"]],
  ["Progress", "Free basics, more in Premium", ["Mileage, long runs, pace and completion", "Marathon prediction with a range and its reasons", "Personal bests and race history", "Heart-rate and load trends in Elite"]],
  ["Your race, anywhere in the world", "Free, with the countdown and course file in Premium", ["Usual weather, altitude and time difference for any town", "Hill, heat and altitude practice in your plan, when your race needs it", "A long run that rehearses race morning", "A dated countdown for that race", "Splits that follow the hills, from the course file"]],
  ["Race day", "Premium", ["Split times for three pacing strategies", "A fuelling schedule from the products you have practised with", "Kit and preparation checklists"]],
  ["Marathon Academy", "Selected articles free", ["Training, pacing, nutrition, sleep and more", "Practical, short and jargon-free"]],
] as const;
export default function Page() {
  return (
    <>
      <PageIntro title="Everything between today and the finish line">One place for the plan, the training and race day.</PageIntro>
      <Section><div className="divide-y border-y">{FEATURES.map(([t, tier, list]) => <section key={t} className="grid gap-4 py-10 sm:py-14 md:grid-cols-[1fr_1.4fr] md:gap-12"><div><h2 className="title text-3xl sm:text-4xl">{t}</h2><p className="mt-1 text-soft">{tier}</p></div><ul className="grid gap-x-10 gap-y-3 text-lg text-soft lg:grid-cols-2">{list.map((x) => <li key={x}>{x}</li>)}</ul></section>)}</div></Section>
      <div className="field-light"><Section><h2 className="display text-[clamp(30px,3.6vw,52px)]">Devices and apps</h2><p className="mt-3 max-w-2xl text-lg text-soft">You never need one. Here is where each connection stands today.</p><dl className="mt-8 divide-y border-y"><div className="grid gap-1 py-4 sm:grid-cols-[200px_1fr]"><dt className="font-semibold">Files from a watch or app</dt><dd className="text-soft">Available. Import FIT, TCX and GPX files, several at once, or a whole Garmin export.</dd></div>{PROVIDERS.map((p) => <div key={p.id} className="grid gap-1 py-4 sm:grid-cols-[200px_1fr]"><dt className="font-semibold">{p.name}</dt><dd className="text-soft">{p.reason ?? `Built. ${p.brings} Available in the app once the connection has been switched on.`}</dd></div>)}</dl></Section></div>
      <FinalCta />
    </>
  );
}
