"use client";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { generateMyPlan, setOnboardingStep } from "@/actions/profile";
import { IntegrationList, type ProviderView } from "@/components/app/integrations";
import { ImportRun } from "@/components/app/import-run";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form";
import { Notice, Progress } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import type { Units } from "@/lib/units";
import { STEPS, type StepInput, type StepName } from "@/lib/validation/profile";
import { StepForm } from "./steps";
import { SummaryList, type Line } from "./summary";

const TITLES: Record<number, { title: string; intro: string }> = {
  ...Object.fromEntries(STEPS.map((s) => [s.n, s])),
  8: { title: "Bring in your data", intro: "Optional. Marathon IQ works fully without a watch or a connected account." },
  9: { title: "Check your profile", intro: "This is what your plan will be built from. Change anything that is not right." },
  10: { title: "Your plan, before we build it", intro: "Calculated from your answers just now." },
};
export const INTEGRATION_MESSAGE: Record<string, [boolean, string]> = { connected: [true, "Connected, and your data has been imported."], failed: [false, "The connection did not work, so nothing was linked. Please try again."], cancelled: [false, "Connection cancelled."] };

interface Props {
  step: number; reached: number; forms: { [S in StepName]: StepInput<S> }; units: Units; today: string; healthConsent: boolean; providers: ProviderView[]; integration: string | null;
  summary: Record<StepName, Line[]> | null; missing: { label: string; why: string; step: StepName }[];
  preview: { error: string | null; section?: number; facts: { label: string; value: string }[]; warnings: string[]; assumptions: string[]; phases: { label: string; weeks: number }[] } | null;
}
export function OnboardingStep({ step, reached, forms, units, today, healthConsent, providers, summary, missing, preview, integration }: Props) {
  const router = useRouter(), heading = useRef<HTMLHeadingElement>(null), def = STEPS.find((s) => s.n === step), { title, intro } = TITLES[step];
  const [moving, setMoving] = useState(false);
  useEffect(() => { if (step > 2) heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [step]);
  useEffect(() => { const m = integration && INTEGRATION_MESSAGE[integration]; if (m) (m[0] ? toast.success : toast.error)(m[1]); }, [integration]);
  // After editing from the review screen, go straight back to it.
  const go = (n: number) => { setMoving(true); router.push(`/app/onboarding?step=${n}`); router.refresh(); };
  const advance = async (n: number) => { setMoving(true); await setOnboardingStep(n); go(n); };
  const back = step > 2 ? <Button variant="ghost" onClick={() => go(step - 1)}><ArrowLeft aria-hidden />Back</Button> : undefined;
  const build = useAction(generateMyPlan, { quiet: true, onSuccess: () => router.push("/app/dashboard?welcome=1") });

  return (
    <>
      <div className="mb-8 pt-2">
        <p className="num mb-2 text-sm text-soft">Step {step} of 10</p>
        <Progress value={step * 10} label={`Onboarding, step ${step} of 10`} />
        <h1 ref={heading} tabIndex={-1} className="mt-8 text-3xl font-bold tracking-tight outline-none sm:text-4xl">{title}</h1>
        <p className="mt-2 text-soft">{intro}</p>
      </div>
      {def && <StepForm step={def.name} defaults={forms[def.name]} units={units} today={today} healthConsent={healthConsent} submitLabel={reached >= 9 ? "Save and review" : "Save and continue"} back={back} onSaved={(r) => go(reached >= 9 ? 9 : r!.next)} />}

      {step === 8 && (
        <div className="space-y-6">
          <IntegrationList providers={providers} returnTo="/app/onboarding?step=8" />
          <ImportRun />
          <div className="flex justify-between">{back}<Button loading={moving} onClick={() => advance(9)}>Continue</Button></div>
        </div>
      )}
      {step === 9 && summary && (
        <div className="space-y-6">
          {missing.length > 0 && (
            <Notice title="These would improve your plan">
              <ul className="mt-2 space-y-2">{missing.map((m) => <li key={m.label}><Link className="font-medium text-ink underline underline-offset-4" href={`/app/onboarding?step=${STEPS.find((s) => s.name === m.step)!.n}`}>{m.label}</Link>. {m.why}</li>)}</ul>
            </Notice>
          )}
          <div className="divide-y rounded-lg border">
            {STEPS.filter((s) => summary[s.name].length).map((s) => (
              <section key={s.name} className="p-5">
                <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">{s.title}</h2><Link className="text-[15px] text-soft underline underline-offset-4 hover:text-ink" href={`/app/onboarding?step=${s.n}`}>Edit<span className="sr-only"> {s.title.toLowerCase()}</span></Link></div>
                <SummaryList lines={summary[s.name]} />
              </section>
            ))}
          </div>
          <div className="flex justify-between">{back}<Button loading={moving} onClick={() => advance(10)}>This is right</Button></div>
        </div>
      )}
      {step === 10 && preview && (
        <div className="space-y-6">
          {preview.error ? (
            <Notice role="alert" tone="warning" title="We can't build this plan yet" action={<Button size="sm" onClick={() => go(preview.section ?? 9)}>Change my answers</Button>}>{preview.error}</Notice>
          ) : (
            <>
              <dl className="grid gap-px overflow-hidden rounded-lg border bg-line sm:grid-cols-2">{preview.facts.map((f) => <div key={f.label} className="bg-card p-4"><dt className="text-sm text-soft">{f.label}</dt><dd className="num mt-0.5 text-lg font-semibold">{f.value}</dd></div>)}</dl>
              <div>
                <h2 className="mb-2 font-semibold">How the weeks divide</h2>
                <ol className="flex flex-wrap gap-x-6 gap-y-1 text-[15px]">{preview.phases.map((p) => <li key={p.label}>{p.label} <span className="num text-soft">{p.weeks} {p.weeks === 1 ? "week" : "weeks"}</span></li>)}</ol>
              </div>
              {preview.warnings.map((w) => <Notice key={w} tone="warning">{w}</Notice>)}
              {preview.assumptions.length > 0 && <Notice title="What we assumed"><ul className="list-disc space-y-1 pl-4">{preview.assumptions.map((a) => <li key={a}>{a}</li>)}</ul></Notice>}
              <p className="text-sm text-soft">Marathon IQ gives general training guidance, not medical advice. If you have a heart condition, are pregnant, or have not exercised for a long time, talk to a doctor before you begin.</p>
              {build.result && !build.result.ok && <FormMessage result={build.result} />}
            </>
          )}
          <div className="flex justify-between">{back}{!preview.error && <Button size="lg" loading={build.pending || build.result?.ok} onClick={() => build.run()}>{build.pending ? "Building your plan" : "Build my plan"}</Button>}</div>
        </div>
      )}
    </>
  );
}
