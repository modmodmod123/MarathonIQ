"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { logResult } from "@/actions/training";
import { useServerErrors } from "@/components/auth/forms";
import { Button } from "@/components/ui/button";
import { Choices, Field, FormMessage, Input, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { distanceUnit, type Units } from "@/lib/units";
import { PAIN, PAIN_LABEL, resultSchema } from "@/lib/validation/training";

export interface LogDefaults { completion_status: "completed" | "partial" | "skipped"; distance: string; duration: string; heart_rate: string; perceived_effort: number | null; pain_reported: (typeof PAIN)[number]; notes: string }
const EFFORT = ["", "Very easy", "Easy", "Easy", "Comfortable", "Steady", "Steady, working", "Hard", "Very hard", "Nearly all out", "All out"];

export function LogForm({ workoutId, isRun, units, health, defaults, onDone }: { workoutId: string; isRun: boolean; units: Units; health: boolean; defaults: LogDefaults; onDone?: () => void }) {
  const router = useRouter();
  const form = useForm<any, unknown, any>({ resolver: zodResolver(resultSchema(units) as any) as any, defaultValues: { ...defaults, workoutId, needsDistance: isRun } });
  const { run, pending, result } = useAction(logResult, { onSuccess: () => { onDone?.(); router.refresh(); } });
  useServerErrors(form, result);
  const [raw] = useState(() => form.getValues), e = form.formState.errors as Record<string, { message?: string } | undefined>;
  const status = form.watch("completion_status"), effort = form.watch("perceived_effort"), pain = form.watch("pain_reported"), set = (k: string, v: unknown) => form.setValue(k, v, { shouldDirty: true });
  return (
    <form noValidate onSubmit={form.handleSubmit(() => run(raw()))} className="space-y-6">
      <Choices legend="How did it go?" name="completion_status" columns={3} value={status} onChange={(v) => set("completion_status", v)} options={[{ value: "completed", label: "Did it" }, { value: "partial", label: "Did part" }, { value: "skipped", label: "Skipped" }]} />
      {status !== "skipped" && (
        <>
          <div className="grid items-start gap-5 sm:grid-cols-2">
            <Field label={isRun ? "Distance" : "Distance, if any"} error={e.distance?.message}>{(a) => <Input {...a} inputMode="decimal" autoComplete="off" suffix={distanceUnit(units)} {...form.register("distance")} />}</Field>
            <Field label="Time" hint="For example 52:30 or 1:45:00" error={e.duration?.message}>{(a) => <Input {...a} autoComplete="off" {...form.register("duration")} />}</Field>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Perceived effort <span className="font-normal text-soft">(optional, but it helps your plan learn)</span></legend>
            <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <label key={n} className="figure flex h-12 items-center justify-center rounded-md border border-muted text-xl transition-colors hover:border-ink has-checked:border-brand has-checked:bg-brand has-checked:text-on-brand has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand">
                  <input type="radio" name="effort" className="sr-only" checked={effort === n} onChange={() => set("perceived_effort", n)} onClick={() => effort === n && set("perceived_effort", null)} aria-label={`${n}, ${EFFORT[n]}`} />{n}
                </label>
              ))}
            </div>
            <p className="mt-1.5 min-h-5 text-sm text-soft" aria-live="polite">{effort ? EFFORT[effort] : "1 is very easy, 10 is all out."}</p>
          </fieldset>
          {health && <Field label="Average heart rate" optional error={e.heart_rate?.message} className="sm:max-w-60">{(a) => <Input {...a} inputMode="numeric" autoComplete="off" suffix="bpm" {...form.register("heart_rate")} />}</Field>}
        </>
      )}
      <Choices legend="Any pain?" name="pain_reported" value={pain} onChange={(v) => set("pain_reported", v)} options={PAIN.map((p) => ({ value: p, ...PAIN_LABEL[p] }))} />
      {pain === "urgent" && <Notice tone="error" role="alert" title="Stop exercising and get medical help">Chest pain, fainting or severe breathlessness during exercise needs prompt medical attention. If it is happening now, call your local emergency number.</Notice>}
      {pain === "altered_stride" && <Notice tone="warning">Pain that changes how you run is a reason to stop running for now and speak to a physiotherapist or doctor.</Notice>}
      <Field label="Notes" optional error={e.notes?.message}>{(a) => <Textarea {...a} {...form.register("notes")} />}</Field>
      {result && !result.ok && <FormMessage result={result} />}
      <Button type="submit" loading={pending} className="w-full sm:w-auto">{status === "skipped" ? "Mark as skipped" : "Save result"}</Button>
    </form>
  );
}
