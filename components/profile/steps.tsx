"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type ReactNode } from "react";
import { useForm, type DefaultValues, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { saveProfileStep } from "@/actions/profile";
import { useServerErrors } from "@/components/auth/forms";
import { Button } from "@/components/ui/button";
import { Checkbox, Choices, Field, FormMessage, Input, Scale, Select, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/cn";
import { HOW_LABEL } from "@/lib/metrics";
import { DAY_NAMES } from "@/lib/training/dates";
import { distanceUnit, type Units } from "@/lib/units";
import { RACES, RECOVERY_OPTIONS, SOURCES, stepSchemas, type StepInput, type StepName } from "@/lib/validation/profile";

type Form<S extends StepName> = UseFormReturn<StepInput<S> & FieldValues, unknown, any>;
export interface StepProps { step: StepName; defaults: StepInput<StepName>; units: Units; today: string; healthConsent: boolean; submitLabel: string; onSaved: (r: { next: number; needsReview: boolean } | undefined) => void; back?: ReactNode }

/** One form per step. Onboarding and the profile editor render the same component, so they can never drift apart. */
export function StepForm({ step, defaults, units, today, healthConsent, submitLabel, onSaved, back }: StepProps) {
  const form = useForm<FieldValues, unknown, any>({ resolver: zodResolver(stepSchemas[step]({ units, today, raceDate: step === "goal" ? (defaults as StepInput<"goal">).race_date : null }) as any) as any, defaultValues: defaults as DefaultValues<FieldValues>, shouldFocusError: true });
  const { run, pending, result } = useAction((v: unknown) => saveProfileStep(step, v), { onSuccess: onSaved });
  useServerErrors(form, result);
  const raw = useState(() => form.getValues)[0];
  const props = { form: form as never, units, today, healthConsent };
  const Body = BODIES[step] as (p: BodyProps<StepName>) => ReactNode;
  const failed = form.formState.isSubmitted && Object.keys(form.formState.errors).length > 0;
  return (
    // The server re-parses the raw answers with the same schema, so send what was typed, not the converted values.
    <form onSubmit={form.handleSubmit(() => run(raw()))} noValidate className="space-y-7">
      <Body {...props} />
      {failed && !result && <p role="alert" className="text-[15px] text-error">Please check the highlighted answers above.</p>}
      {result && !result.ok && <FormMessage result={result} />}
      <div className="flex items-center justify-between gap-3">{back ?? <span />}<Button type="submit" loading={pending}>{submitLabel}</Button></div>
    </form>
  );
}
interface BodyProps<S extends StepName> { form: Form<S>; units: Units; today: string; healthConsent: boolean }
const err = (form: UseFormReturn<any, unknown, any>, path: string): string | undefined => {
  let e: any = form.formState.errors;
  for (const k of path.split(".")) e = e?.[k];
  return e?.message;
};
const Grid = ({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 }) => <div className={cn("grid items-start gap-5", cols === 2 ? "sm:grid-cols-2" : "sm:grid-cols-3")}>{children}</div>;
const Why = ({ children }: { children: ReactNode }) => <p className="border-l-2 border-line pl-3 text-sm text-soft">{children}</p>;

/** Text input with an "I don't know" switch that clears and disables it. */
function Known({ form, name, label, hint, suffix, optional, ...rest }: { form: UseFormReturn<any, unknown, any>; name: string; label: string; hint?: string; suffix?: string; optional?: boolean; placeholder?: string; inputMode?: "decimal" | "numeric" | "text" }) {
  const [unknown, setUnknown] = useState(false);
  return (
    <div>
      <Field label={label} hint={hint} error={err(form, name)} optional={optional}>{(a) => <Input {...a} {...rest} suffix={suffix} disabled={unknown} inputMode={rest.inputMode ?? "decimal"} autoComplete="off" {...form.register(name as Path<FieldValues>)} />}</Field>
      <label className="mt-1.5 inline-flex min-h-8 items-center gap-2 text-sm text-soft">
        <input type="checkbox" className="size-4 accent-lime" checked={unknown} onChange={(e) => { setUnknown(e.target.checked); if (e.target.checked) { form.setValue(name, ""); form.clearErrors(name); } }} />I don&apos;t know<span className="sr-only"> my {label.toLowerCase()}</span>
      </label>
    </div>
  );
}
const NoConsent = () => <Notice title="Health data is switched off">You chose not to share health information, so there is nothing to fill in here. Your plan will rely on your running history and availability. You can switch this on in About you.</Notice>;

function Personal({ form, units }: BodyProps<"personal">) {
  const { register, watch } = form, consent = watch("health_consent");
  return (
    <>
      <Grid>
        <Field label="First name" error={err(form, "first_name")}>{(a) => <Input {...a} autoComplete="given-name" {...register("first_name")} />}</Field>
        <Field label="Date of birth" hint="Sets how often we schedule recovery weeks." error={err(form, "date_of_birth")}>{(a) => <Input {...a} type="date" autoComplete="bday" {...register("date_of_birth")} />}</Field>
      </Grid>
      <div className="rounded-lg border bg-surface p-4">
        <Checkbox {...register("health_consent")} label={<strong className="font-semibold">Use my health information to personalise training</strong>}
          hint="This covers weight, heart rate, sleep, check-ins and injuries. It is used only for your plan and insights, never sold, and never used for advertising. You can withdraw this at any time, which deletes the data. Without it you still get a plan." />
      </div>
      {consent && (
        <>
          <Grid>
            <Field label="Height" optional error={err(form, "height")}>{(a) => <Input {...a} inputMode="decimal" suffix={units === "metric" ? "cm" : "in"} {...register("height")} />}</Field>
            <Field label="Weight" optional error={err(form, "weight")}>{(a) => <Input {...a} inputMode="decimal" suffix={units === "metric" ? "kg" : "lb"} {...register("weight")} />}</Field>
          </Grid>
          <Why>Height and weight add context to your records. They never decide how hard you train, and we never set weight-loss targets.</Why>
          <Grid>
            <Field label="Body fat" optional error={err(form, "body_fat")}>{(a) => <Input {...a} inputMode="decimal" suffix="%" {...register("body_fat")} />}</Field>
            <Field label="Sex, for physiology" optional hint="Can help interpret fitness test results." error={err(form, "sex_information")}>{(a) => <Select {...a} {...register("sex_information")}><option value="">Prefer not to say</option><option value="female">Female</option><option value="male">Male</option><option value="intersex">Intersex</option></Select>}</Field>
            <Field label="Gender identity" optional hint="In your own words. Never used in training calculations." error={err(form, "gender_information")}>{(a) => <Input {...a} autoComplete="off" {...register("gender_information")} />}</Field>
          </Grid>
        </>
      )}
    </>
  );
}
function Background({ form, units, today }: BodyProps<"background">) {
  const { register, watch, setValue } = form, u = distanceUnit(units);
  return (
    <>
      <Choices legend="Which describes you best?" name="experience_level" value={watch("experience_level")} onChange={(v) => setValue("experience_level", v as "beginner", { shouldValidate: true })} error={err(form, "experience_level")} options={[
        { value: "beginner", label: "New to running", hint: "Running for less than a year, or building up from run-walking" },
        { value: "novice", label: "Regular runner", hint: "Running most weeks, new to structured training" },
        { value: "intermediate", label: "Experienced", hint: "Comfortable with tempo runs or intervals, training for times" },
        { value: "advanced", label: "Advanced", hint: "Years of structured training and high weekly mileage" }]} />
      <Grid cols={3}>
        <Field label="Years running" optional error={err(form, "years_running")}>{(a) => <Input {...a} inputMode="decimal" {...register("years_running")} />}</Field>
        <Field label="Marathons finished" optional error={err(form, "marathons_completed")}>{(a) => <Input {...a} inputMode="numeric" {...register("marathons_completed")} />}</Field>
        <Field label="Runs per week" optional error={err(form, "runs_per_week")}>{(a) => <Input {...a} inputMode="numeric" {...register("runs_per_week")} />}</Field>
      </Grid>
      <Grid cols={3}>
        <Known form={form} name="weekly_distance" label="Average weekly distance" hint="Over the last 4 to 6 weeks." suffix={u} />
        <Known form={form} name="longest_run" label="Longest run" hint="In the last 8 weeks." suffix={u} />
        <Known form={form} name="typical_pace" label="Typical easy pace" hint={units === "metric" ? "Minutes per km, like 6:15." : "Minutes per mile, like 10:00."} suffix={`/${u}`} inputMode="text" />
      </Grid>
      <fieldset>
        <legend className="font-semibold">Race results</legend>
        <p className="mt-1 mb-4 text-[15px] text-soft">One result from the last 12 months is enough to set your paces. A timed solo effort counts. Leave the rest blank.</p>
        <div className="divide-y rounded-lg border">
          {RACES.map((r) => {
            const label = { "5k": "5K", "10k": "10K", half: "Half marathon", marathon: "Marathon" }[r];
            return (
              <div key={r} className="grid items-start gap-3 p-4 sm:grid-cols-[8rem_1fr_1fr]">
                <span className="font-medium sm:pt-9">{label}</span>
                <Field label="Finish time" error={err(form, `races.${r}.time`)}>{(a) => <Input {...a} aria-label={`${label} finish time`} placeholder={r === "5k" ? "27:30" : r === "10k" ? "56:40" : r === "half" ? "2:05:00" : "4:20:00"} autoComplete="off" {...register(`races.${r}.time`)} />}</Field>
                <Field label="Date" error={err(form, `races.${r}.date`)}>{(a) => <Input {...a} aria-label={`${label} date`} type="date" max={today} {...register(`races.${r}.date`)} />}</Field>
              </div>
            );
          })}
        </div>
      </fieldset>
    </>
  );
}
function Metrics({ form, units, today, healthConsent }: BodyProps<"metrics">) {
  if (!healthConsent) return <NoConsent />;
  const rows = [
    ["resting_hr", "Resting heart rate", "bpm", "Measured on waking, before getting up."], ["max_hr", "Maximum heart rate", "bpm", "Only a measured maximum is used. Age formulas are too unreliable."],
    ["lactate_threshold_hr", "Threshold heart rate", "bpm", "From a lab or field test."], ["lactate_threshold_pace", "Threshold pace", `/${distanceUnit(units)}`, "Minutes and seconds, like 4:55."],
    ["vo2max", "VO2 max", "", "Watch values are estimates."], ["hrv", "Heart rate variability", "ms", "Your typical overnight value."], ["cadence", "Running cadence", "spm", "Steps per minute at easy pace."],
  ] as const;
  return (
    <div className="divide-y rounded-lg border">
      {rows.map(([k, label, unit, hint]) => (
        <div key={k} className="grid items-start gap-3 p-4 sm:grid-cols-[1.3fr_1fr_1fr]">
          <Known form={form} name={`${k}.value`} label={label} hint={hint} suffix={unit} inputMode={k === "lactate_threshold_pace" ? "text" : "decimal"} />
          <Field label="How do you know?">{(a) => <Select {...a} aria-label={`${label}: how do you know?`} {...form.register(`${k}.how` as never)}>{SOURCES.map((s) => <option key={s} value={s}>{HOW_LABEL[s]}</option>)}</Select>}</Field>
          <Field label="Date recorded" error={err(form, `${k}.date`)}>{(a) => <Input {...a} aria-label={`${label}: date recorded`} type="date" max={today} {...form.register(`${k}.date` as never)} />}</Field>
        </div>
      ))}
    </div>
  );
}
function Recovery({ form, healthConsent }: BodyProps<"recovery">) {
  const { register, watch, setValue } = form, limit = watch("current_limitation"), prefs = watch("recovery_preferences") as string[];
  return (
    <>
      {healthConsent ? (
        <>
          <Grid cols={3}>
            <Known form={form} name="sleep_duration" label="Typical sleep" suffix="hours" hint="On a normal night." />
            <Scale legend="Sleep quality" name="sleep_quality" low="Poor" high="Great" value={watch("sleep_quality")} onChange={(v) => setValue("sleep_quality", v)} />
            <Scale legend="Fatigue from training" name="training_fatigue" low="Fresh" high="Exhausted" value={watch("training_fatigue")} onChange={(v) => setValue("training_fatigue", v)} />
          </Grid>
          <Choices columns={3} legend="Any injury or physical limitation right now?" name="current_limitation" value={limit} onChange={(v) => setValue("current_limitation", v as "none", { shouldValidate: true })} error={err(form, "current_limitation")} options={[
            { value: "none", label: "None" }, { value: "managing", label: "Managing something", hint: "I can run normally, with care" }, { value: "limiting", label: "It affects my running", hint: "It changes how, or how much, I run" }]} />
          {limit === "limiting" && <Notice tone="warning" title="Please have this assessed first">See a doctor or physiotherapist before starting marathon training. We will begin gently, but we cannot judge whether it is safe for you to run.</Notice>}
          {(limit === "managing" || limit === "limiting") && <Field label="Anything to note about it?" optional hint="A few words are enough. Please leave out medical details you would not want stored." error={err(form, "limitation_notes")}>{(a) => <Textarea {...a} {...register("limitation_notes")} />}</Field>}
          <Field label="Past running injuries" optional hint="For example: shin splints in 2024. This adds more low-impact options to your plan." error={err(form, "injury_history")}>{(a) => <Textarea {...a} {...register("injury_history")} />}</Field>
        </>
      ) : <NoConsent />}
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">How do you like to recover? <span className="font-normal text-soft">(optional)</span></legend>
        <div className="grid sm:grid-cols-2">{RECOVERY_OPTIONS.map((o) => <Checkbox key={o} label={o} checked={prefs.includes(o)} onChange={(e) => setValue("recovery_preferences", (e.target.checked ? [...prefs, o] : prefs.filter((x) => x !== o)) as never)} />)}</div>
      </fieldset>
    </>
  );
}
function Availability({ form }: BodyProps<"availability">) {
  const { register, watch, setValue } = form, days = watch("available_days") as number[], long = watch("long_run_day") as number | null;
  return (
    <>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">Which days can you train?</legend>
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
          {DAY_NAMES.map((d, n) => (
            <label key={d} className="flex h-11 items-center justify-center rounded-md border border-muted font-semibold transition-colors hover:border-ink has-checked:border-lime has-checked:bg-lime has-checked:text-on-lime has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-lime">
              <input type="checkbox" className="sr-only" aria-label={d} checked={days.includes(n)} onChange={(e) => {
                const next = e.target.checked ? [...days, n].sort() : days.filter((x) => x !== n);
                setValue("available_days", next, { shouldValidate: form.formState.isSubmitted });
                if (long != null && !next.includes(long)) setValue("long_run_day", null as never);
              }} />{d.slice(0, 3)}
            </label>
          ))}
        </div>
        <p className="mt-1.5 text-sm text-soft">Unselected days are always rest days. We may not use every day you choose.</p>
        {err(form, "available_days") && <p role="alert" className="mt-1 text-sm text-error">{err(form, "available_days")}</p>}
      </fieldset>
      <Grid cols={3}>
        <Field label="Long-run day" error={err(form, "long_run_day")}>{(a) => (
          <Select {...a} value={long ?? ""} onChange={(e) => setValue("long_run_day", (e.target.value === "" ? null : Number(e.target.value)) as number, { shouldValidate: true })}>
            <option value="">Choose a day</option>{days.map((d) => <option key={d} value={d}>{DAY_NAMES[d]}</option>)}
          </Select>)}</Field>
        <Field label="Time for a normal session" error={err(form, "session_minutes")}>{(a) => <Input {...a} inputMode="numeric" suffix="min" placeholder="60" {...register("session_minutes")} />}</Field>
        <Field label="Time for the long run" hint="Later long runs can take 3 hours." error={err(form, "long_run_minutes")}>{(a) => <Input {...a} inputMode="numeric" suffix="min" placeholder="180" {...register("long_run_minutes")} />}</Field>
      </Grid>
      <Grid>
        <Field label="Strength equipment">{(a) => <Select {...a} {...register("strength_access")}><option value="none">None, bodyweight only</option><option value="home">Some at home</option><option value="gym">Gym access</option></Select>}</Field>
        <Field label="Where will you run?">{(a) => <Select {...a} {...register("environment")}><option value="outdoor">Outdoors</option><option value="treadmill">Treadmill</option><option value="both">Both</option></Select>}</Field>
      </Grid>
      <Field label="Work or schedule constraints" optional hint="Your coach can take this into account. The schedule itself uses the days above." error={err(form, "schedule_constraints")}>{(a) => <Textarea {...a} placeholder="For example: night shifts every third week" {...register("schedule_constraints")} />}</Field>
    </>
  );
}
function Goal({ form, today }: BodyProps<"goal">) {
  const { register, watch, setValue } = form, type = watch("goal_type");
  return (
    <>
      <Grid>
        <Field label="Marathon" error={err(form, "race_name")}>{(a) => <Input {...a} placeholder="Dublin Marathon" autoComplete="off" {...register("race_name")} />}</Field>
        <Field label="Location" optional error={err(form, "race_location")}>{(a) => <Input {...a} autoComplete="off" {...register("race_location")} />}</Field>
        <Field label="Race date" hint="Check the date on the organiser's website." error={err(form, "race_date")}>{(a) => <Input {...a} type="date" min={today} {...register("race_date")} />}</Field>
        <Field label="Programme length" hint="We check this against your current base." error={err(form, "programme_duration")}>{(a) => (
          <Select {...a} value={watch("programme_duration") ?? ""} onChange={(e) => setValue("programme_duration", Number(e.target.value) as 12, { shouldValidate: true })}>
            <option value="">Choose a length</option><option value="12">12 weeks</option><option value="16">16 weeks</option><option value="20">20 weeks</option><option value="24">24 weeks</option><option value="26">6 months</option><option value="52">12-month pathway</option>
          </Select>)}</Field>
      </Grid>
      <Choices legend="Is this your first marathon?" name="first" value={watch("first_marathon") ? "yes" : "no"} onChange={(v) => setValue("first_marathon", v === "yes")} options={[{ value: "yes", label: "Yes, my first" }, { value: "no", label: "No, I have run one before" }]} />
      <Choices legend="What matters most?" name="goal_type" value={type} onChange={(v) => setValue("goal_type", v as "finish", { shouldValidate: true })} error={err(form, "goal_type")} options={[
        { value: "finish", label: "Finish comfortably" }, { value: "improve", label: "Improve on last time" }, { value: "target_time", label: "Hit a target time" }, { value: "personal_best", label: "Run a personal best" }]} />
      {type !== "finish" && <Field label="Target finish time" optional={type !== "target_time"} hint="Hours, minutes and seconds, like 3:45:00." error={err(form, "target_time")} className="sm:max-w-xs">{(a) => <Input {...a} placeholder="3:45:00" autoComplete="off" {...register("target_time")} />}</Field>}
      <Choices columns={3} legend="How hard do you want to train?" name="intensity" value={watch("intensity_preference")} onChange={(v) => setValue("intensity_preference", v as "balanced")} options={[
        { value: "conservative", label: "Conservative", hint: "Slower build, one hard session a week at most" }, { value: "balanced", label: "Balanced", hint: "Right for most runners" }, { value: "ambitious", label: "Ambitious", hint: "Slightly higher peak, same safety limits" }]} />
    </>
  );
}
const BODIES = { personal: Personal, background: Background, metrics: Metrics, recovery: Recovery, availability: Availability, goal: Goal };
