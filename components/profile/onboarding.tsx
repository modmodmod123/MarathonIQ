"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { finishSetup } from "@/actions/profile";
import { useServerErrors } from "@/components/auth/forms";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/form";
import { Notice, Progress } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import type { Units } from "@/lib/units";
import { safetySchema, SETUP, type SafetyInput, type StepInput } from "@/lib/validation/profile";
import { err, HealthConsent, Injuries, StepForm } from "./steps";

interface Props { step: number; forms: { goal: StepInput<"goal">; background: StepInput<"background">; availability: StepInput<"availability">; safety: SafetyInput }; units: Units; today: string }
/** Setup: four screens, then the plan. */
export function Setup({ step, forms, units, today }: Props) {
  const router = useRouter(), heading = useRef<HTMLHeadingElement>(null), def = SETUP[step - 1];
  useEffect(() => { if (step > 1) heading.current?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [step]);
  const back = step > 1 ? <Button variant="ghost" onClick={() => router.push(`/app/onboarding?step=${step - 1}`)}><ArrowLeft aria-hidden />Back</Button> : undefined;
  return (
    <>
      <div className="mb-8 pt-2">
        <p className="num mb-2 text-sm text-soft">Step {step} of {SETUP.length}</p>
        <Progress value={(step / SETUP.length) * 100} label={`Setup, step ${step} of ${SETUP.length}`} />
        <h1 ref={heading} tabIndex={-1} className="display mt-8 text-[clamp(36px,6vw,64px)] outline-none">{def.title}</h1>
        <p className="mt-3 max-w-xl text-lg text-soft">{def.intro}</p>
      </div>
      {def.name === "safety" ? <SafetyForm defaults={forms.safety} units={units} today={today} back={back} />
        // Without a step in the address, the page opens the first screen that still needs an answer.
        : <StepForm quick step={def.name} defaults={forms[def.name]} units={units} today={today} healthConsent={false} submitLabel="Continue" back={back} onSaved={() => { router.push("/app/onboarding"); router.refresh(); }} />}
    </>
  );
}

/** Which screen fixes each reason a plan cannot be built. */
const FIX: Record<string, number> = { goal: 1, background: 2, invalid: 2, availability: 3 };
function SafetyForm({ defaults, units, today, back }: { defaults: SafetyInput; units: Units; today: string; back: ReactNode }) {
  const router = useRouter(), form = useForm({ resolver: zodResolver(safetySchema({ units, today })), defaultValues: defaults }), { register, watch } = form;
  const { run, pending, result } = useAction(finishSetup, { quiet: true, onSuccess: () => router.push("/app/dashboard?welcome=1") });
  useServerErrors(form as never, result);
  const fix = result && !result.ok ? FIX[result.fields?.section ?? ""] : undefined;
  return (
    <form onSubmit={form.handleSubmit((v) => run(v))} noValidate className="space-y-7">
      <Field label="Date of birth" hint="You need to be 18 or over. It also sets how often you get a recovery week." error={err(form as never, "date_of_birth")} className="sm:max-w-xs">{(a) => <Input {...a} type="date" autoComplete="bday" {...register("date_of_birth")} />}</Field>
      <HealthConsent {...register("health_consent")} />
      {watch("health_consent") ? <Injuries form={form as never} /> : <p className="text-[15px] text-soft">If you agree, we ask about injuries so the plan can go easier on you. If you prefer not to, your plan cannot allow for one.</p>}
      <p className="text-sm text-soft">Marathon IQ gives general training guidance, not medical advice. If you have a heart condition, are pregnant, or have not exercised for a long time, talk to a doctor before you begin.</p>
      {result && !result.ok && (fix ? <Notice role="alert" tone="warning" title="We can't build this plan yet" action={<Button size="sm" onClick={() => router.push(`/app/onboarding?step=${fix}`)}>Change my answers</Button>}>{result.message}</Notice> : <FormMessage result={result} />)}
      <div className="flex items-center justify-between gap-3">{back}<Button type="submit" size="lg" loading={pending || result?.ok}>{pending ? "Building your plan" : "Build my plan"}</Button></div>
    </form>
  );
}
