"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { saveCheckin } from "@/actions/training";
import { useServerErrors } from "@/components/auth/forms";
import { Button } from "@/components/ui/button";
import { Choices, Field, FormMessage, Input, Scale, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { checkinSchema, PAIN, PAIN_LABEL } from "@/lib/validation/training";

const QUESTIONS = [["energy_level", "Energy", "Drained", "Full of energy"], ["soreness_level", "Muscle soreness", "None", "Very sore"], ["sleep_quality", "Sleep quality", "Poor", "Excellent"], ["stress_level", "Stress", "Relaxed", "Very stressed"], ["recovery_rating", "How recovered do you feel?", "Not at all", "Fully"]] as const;
export interface CheckinDefaults { sleep_duration: string; sleep_quality: number | null; energy_level: number | null; soreness_level: number | null; stress_level: number | null; recovery_rating: number | null; pain_reported: (typeof PAIN)[number]; notes: string }

export function CheckinForm({ defaults, saved }: { defaults: CheckinDefaults; saved: boolean }) {
  const router = useRouter(), form = useForm<any, unknown, any>({ resolver: zodResolver(checkinSchema as any) as any, defaultValues: defaults });
  const save = useAction(saveCheckin, { onSuccess: () => { window.scrollTo(0, 0); router.refresh(); } }), [raw] = useState(() => form.getValues);
  useServerErrors(form, save.result);
  const e = form.formState.errors as Record<string, { message?: string } | undefined>, pain = form.watch("pain_reported");
  return (
    <form noValidate onSubmit={form.handleSubmit(() => save.run(raw()))} className="space-y-6">
      <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
        <Field label="Hours of sleep" error={e.sleep_duration?.message}>{(a) => <Input {...a} inputMode="decimal" autoComplete="off" suffix="hours" {...form.register("sleep_duration")} />}</Field>
        {QUESTIONS.map(([k, legend, low, high]) => <Scale key={k} legend={legend} name={k} low={low} high={high} value={form.watch(k)} onChange={(v) => form.setValue(k, v, { shouldDirty: true })} />)}
      </div>
      <Choices legend="Any pain today?" name="pain" value={pain} onChange={(v) => form.setValue("pain_reported", v)} options={PAIN.map((p) => ({ value: p, ...PAIN_LABEL[p] }))} />
      {pain === "urgent" && <Notice tone="error" role="alert" title="Please get medical help before training again">Chest pain, fainting or unusual breathlessness needs prompt medical attention. If it is happening now, call your local emergency number.</Notice>}
      <Field label="Notes" optional error={e.notes?.message}>{(a) => <Textarea {...a} {...form.register("notes")} />}</Field>
      {save.result && !save.result.ok && <FormMessage result={save.result} />}
      <div className="flex flex-wrap items-center gap-4"><Button type="submit" loading={save.pending}>{saved ? "Update check-in" : "Save check-in"}</Button><p className="text-sm text-soft">Skip anything you like.</p></div>
    </form>
  );
}
