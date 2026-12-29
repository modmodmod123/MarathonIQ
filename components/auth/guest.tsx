"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { keepPlan, startAsGuest } from "@/actions/guest";
import { useServerErrors } from "@/components/auth/forms";
import { Button } from "@/components/ui/button";
import { Checkbox, Choices, Field, FormMessage, Input } from "@/components/ui/form";
import { useAction } from "@/hooks/use-action";
import { guestSchema, keepSchema } from "@/lib/validation/auth";

export function GuestForm() {
  const { run, pending, result } = useAction(startAsGuest, { quiet: true });
  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm({ resolver: zodResolver(guestSchema), defaultValues: { preferred_units: "metric" as const, terms: false as true, timezone: "UTC" } });
  useEffect(() => setValue("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"), [setValue]);
  return (
    <form onSubmit={handleSubmit((v) => run(v))} noValidate className="space-y-5">
      <Choices legend="Units" name="preferred_units" value={watch("preferred_units")} onChange={(v) => setValue("preferred_units", v as "metric")} options={[{ value: "metric", label: "Kilometres" }, { value: "imperial", label: "Miles" }]} />
      <Checkbox {...register("terms")} error={errors.terms?.message} label={<>I am 18 or over and accept the <Link className="underline underline-offset-4" href="/terms" target="_blank">terms and conditions<span className="sr-only"> (opens in a new tab)</span></Link>.</>} />
      <p className="text-sm text-soft">Your plan opens only in this browser. A cookie keeps you signed in for up to 60 days after your last visit. After that, or if you clear your cookies, the plan cannot be recovered. The <Link className="underline underline-offset-4" href="/privacy" target="_blank">privacy policy<span className="sr-only"> (opens in a new tab)</span></Link> explains what we store.</p>
      <FormMessage result={result} />
      <Button type="submit" loading={pending} className="w-full">Start as a guest</Button>
      <p className="text-center text-[15px] text-soft">Rather have an account? <Link className="text-ink underline underline-offset-4" href="/signup">Create one</Link></p>
    </form>
  );
}
export function KeepPlanForm({ name }: { name: string }) {
  const { run, pending, result } = useAction(keepPlan, { quiet: true });
  const form = useForm({ resolver: zodResolver(keepSchema), defaultValues: { first_name: name, email: "", password: "", marketing: false } }), { register, handleSubmit, formState: { errors } } = form;
  useServerErrors(form, result);
  return (
    <form onSubmit={handleSubmit((v) => run(v))} noValidate className="space-y-5">
      <Field label="First name" error={errors.first_name?.message}>{(a) => <Input {...a} autoComplete="given-name" {...register("first_name")} />}</Field>
      <Field label="Email" error={errors.email?.message}>{(a) => <Input {...a} type="email" autoComplete="email" {...register("email")} />}</Field>
      <Field label="Password" hint="At least 10 characters, with letters and numbers." error={errors.password?.message}>{(a) => <Input {...a} type="password" autoComplete="new-password" {...register("password")} />}</Field>
      <Checkbox {...register("marketing")} label="Email me training tips and product news. Optional, and you can change this any time." />
      <FormMessage result={result} />
      <Button type="submit" loading={pending}>Create account and keep my plan</Button>
    </form>
  );
}
/** Reminds guests, on every page but the one that solves it. */
export function GuestBar() {
  if (usePathname() === "/app/save-plan") return null;
  return <p className="border-b px-4 py-2 text-center text-sm text-soft print:hidden">You are a guest, so this plan opens only in this browser. <Link className="font-semibold whitespace-nowrap text-ink underline underline-offset-4" href="/app/save-plan">Create an account to keep it</Link></p>;
}
