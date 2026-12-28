"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { addRaceResult, addRun, deleteRaceResult, deleteRun } from "@/actions/training";
import { useServerErrors } from "@/components/auth/forms";
import { Button } from "@/components/ui/button";
import { Choices, Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { Confirm, Dialog } from "@/components/ui/overlay";
import { useAction } from "@/hooks/use-action";
import { distanceUnit, type Units } from "@/lib/units";
import { raceResultSchema, runSchema } from "@/lib/validation/training";

function useSchemaForm(schema: unknown, defaultValues: Record<string, unknown>, action: (v: unknown) => ReturnType<typeof addRun>, done: () => void) {
  const router = useRouter(), form = useForm<any, unknown, any>({ resolver: zodResolver(schema as any) as any, defaultValues }), [raw] = useState(() => form.getValues);
  const save = useAction(action, { onSuccess: () => { form.reset(); done(); router.refresh(); } });
  useServerErrors(form, save.result);
  return { form, save, submit: form.handleSubmit(() => save.run(raw())), e: form.formState.errors as Record<string, { message?: string } | undefined> };
}
export function AddRun({ units, today, health }: { units: Units; today: string; health: boolean }) {
  const [open, setOpen] = useState(false);
  const { form, save, submit, e } = useSchemaForm(runSchema(units, today), { activity_type: "run", activity_date: today, distance: "", duration: "", heart_rate: "", notes: "" }, addRun, () => setOpen(false));
  return (
    <Dialog open={open} onOpenChange={setOpen} trigger={<Button variant="secondary"><Plus aria-hidden />Add a run</Button>} title="Add a run" description="For running outside your plan. Planned sessions are logged from their own page.">
      <form noValidate onSubmit={submit} className="space-y-5">
        <Choices legend="Type" name="type" columns={3} value={form.watch("activity_type")} onChange={(v) => form.setValue("activity_type", v)} options={[{ value: "run", label: "Run" }, { value: "race", label: "Race" }, { value: "cross_training", label: "Cross-training" }]} />
        <Field label="Date" error={e.activity_date?.message}>{(a) => <Input {...a} type="date" max={today} {...form.register("activity_date")} />}</Field>
        <div className="grid items-start gap-5 sm:grid-cols-2">
          <Field label="Distance" optional={form.watch("activity_type") === "cross_training"} error={e.distance?.message}>{(a) => <Input {...a} inputMode="decimal" suffix={distanceUnit(units)} {...form.register("distance")} />}</Field>
          <Field label="Time" hint="For example 52:30" error={e.duration?.message}>{(a) => <Input {...a} {...form.register("duration")} />}</Field>
        </div>
        {health && <Field label="Average heart rate" optional error={e.heart_rate?.message}>{(a) => <Input {...a} inputMode="numeric" suffix="bpm" {...form.register("heart_rate")} />}</Field>}
        <Field label="Notes" optional error={e.notes?.message}>{(a) => <Textarea {...a} {...form.register("notes")} />}</Field>
        {save.result && !save.result.ok && <FormMessage result={save.result} />}
        <Button type="submit" loading={save.pending}>Save run</Button>
      </form>
    </Dialog>
  );
}
export function AddRace({ today }: { today: string }) {
  const [open, setOpen] = useState(false);
  const { form, save, submit, e } = useSchemaForm(raceResultSchema(today), { distance_type: "", time: "", race_date: "", race_name: "" }, addRaceResult, () => setOpen(false));
  return (
    <Dialog open={open} onOpenChange={setOpen} trigger={<Button variant="secondary" size="sm"><Plus aria-hidden />Add race result</Button>} title="Add a race result" description="Races and all-out time trials are the best evidence for your marathon estimate.">
      <form noValidate onSubmit={submit} className="space-y-5">
        <Field label="Distance" error={e.distance_type?.message}>{(a) => <Select {...a} {...form.register("distance_type")}><option value="">Choose</option><option value="5k">5K</option><option value="10k">10K</option><option value="half">Half marathon</option><option value="marathon">Marathon</option></Select>}</Field>
        <div className="grid items-start gap-5 sm:grid-cols-2"><Field label="Finish time" hint="For example 1:58:30" error={e.time?.message}>{(a) => <Input {...a} {...form.register("time")} />}</Field><Field label="Date" error={e.race_date?.message}>{(a) => <Input {...a} type="date" max={today} {...form.register("race_date")} />}</Field></div>
        <Field label="Race name" optional error={e.race_name?.message}>{(a) => <Input {...a} {...form.register("race_name")} />}</Field>
        {save.result && !save.result.ok && <FormMessage result={save.result} />}
        <Button type="submit" loading={save.pending}>Save result</Button>
      </form>
    </Dialog>
  );
}
export function DeleteItem({ kind, id, name }: { kind: "run" | "race"; id: string; name: string }) {
  const router = useRouter(), del = useAction(kind === "run" ? deleteRun : deleteRaceResult, { onSuccess: () => router.refresh() });
  return <Confirm trigger={<Button variant="ghost" size="icon" loading={del.pending} aria-label={`Delete ${name}`}><Trash2 /></Button>} title={`Delete ${name}?`} description="It is removed from your history and charts. This cannot be undone." confirmLabel="Delete" danger onConfirm={() => del.run(id)} />;
}
