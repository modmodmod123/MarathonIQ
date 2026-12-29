"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm, type FieldValues, type Path, type UseFormReturn } from "react-hook-form";
import { logIn, requestReset, resendConfirmation, setPassword, signUp } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Checkbox, Choices, Field, FormMessage, Input } from "@/components/ui/form";
import { useAction } from "@/hooks/use-action";
import type { ActionResult } from "@/lib/action";
import { emailSchema, loginSchema, newPasswordSchema, signupSchema } from "@/lib/validation/auth";

/** Shows server-side field errors next to their inputs. */
export function useServerErrors<T extends FieldValues>(form: UseFormReturn<T, unknown, any>, result: ActionResult<any> | null) {
  useEffect(() => {
    if (result && !result.ok && result.fields) for (const [k, message] of Object.entries(result.fields)) form.setError(k as Path<T>, { type: "server", message });
  }, [form, result]);
}

export function SignupForm() {
  const { run, pending, result } = useAction(signUp, { quiet: true });
  const form = useForm({ resolver: zodResolver(signupSchema), defaultValues: { first_name: "", email: "", password: "", preferred_units: "metric" as const, terms: false as true, marketing: false, timezone: "UTC" } });
  const { register, handleSubmit, watch, setValue, formState: { errors } } = form;
  useServerErrors(form, result);
  useEffect(() => setValue("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"), [setValue]);
  const resend = useAction(resendConfirmation);
  if (result?.ok && result.data) {
    return (
      <div role="status">
        <MailCheck className="size-8 text-brand" aria-hidden />
        <h2 className="mt-4 text-2xl font-bold">Check your email</h2>
        <p className="mt-2 text-soft">We sent a confirmation link to <strong className="text-ink">{result.data.email}</strong>. Open it to start building your plan. It works once.</p>
        <p className="mt-4 text-soft">Already opened it, or had an account before? Then no new email will come. <Link className="text-ink underline underline-offset-4" href="/login">Log in</Link> with your password instead.</p>
        <Button variant="secondary" className="mt-6" loading={resend.pending} onClick={() => resend.run({ email: result.data!.email })}>Send the email again</Button>
      </div>
    );
  }
  return (
    <form onSubmit={handleSubmit((v) => run(v))} noValidate className="space-y-5">
      <Field label="First name" error={errors.first_name?.message}>{(a) => <Input {...a} autoComplete="given-name" {...register("first_name")} />}</Field>
      <Field label="Email" error={errors.email?.message}>{(a) => <Input {...a} type="email" autoComplete="email" {...register("email")} />}</Field>
      <Field label="Password" hint="At least 10 characters, with letters and numbers." error={errors.password?.message}>{(a) => <Input {...a} type="password" autoComplete="new-password" {...register("password")} />}</Field>
      <Choices legend="Units" name="preferred_units" value={watch("preferred_units")} onChange={(v) => setValue("preferred_units", v as "metric")} options={[{ value: "metric", label: "Kilometres" }, { value: "imperial", label: "Miles" }]} />
      <div className="space-y-2">
        <Checkbox {...register("terms")} error={errors.terms?.message} label={<>I am 18 or over and accept the <Link className="underline underline-offset-4" href="/terms" target="_blank">terms and conditions<span className="sr-only"> (opens in a new tab)</span></Link>.</>} />
        <Checkbox {...register("marketing")} label="Email me training tips and product news. Optional, and you can change this any time." />
      </div>
      <p className="text-sm text-soft">We use these details to run your account. The <Link className="underline underline-offset-4" href="/privacy" target="_blank">privacy policy<span className="sr-only"> (opens in a new tab)</span></Link> explains what we store, why, and your rights. We ask separately before using any health information.</p>
      <FormMessage result={result} />
      <Button type="submit" loading={pending} className="w-full">Create account</Button>
      <Button variant="secondary" className="w-full" asChild><Link href="/guest">Continue as guest</Link></Button>
      <p className="text-center text-[15px] text-soft">Already have an account? <Link className="text-ink underline underline-offset-4" href="/login">Log in</Link></p>
    </form>
  );
}
export function LoginForm({ next }: { next?: string }) {
  const { run, pending, result } = useAction((v: unknown) => logIn(v, next), { quiet: true });
  const resend = useAction(resendConfirmation);
  const { register, handleSubmit, getValues, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "", stay: false } });
  return (
    <form onSubmit={handleSubmit((v) => run(v))} noValidate className="space-y-5">
      <Field label="Email" error={errors.email?.message}>{(a) => <Input {...a} type="email" autoComplete="email" {...register("email")} />}</Field>
      <Field label="Password" error={errors.password?.message}>{(a) => <Input {...a} type="password" autoComplete="current-password" {...register("password")} />}</Field>
      <Checkbox {...register("stay")} label="Keep me signed in on this device" hint={<>Uses a cookie that lasts up to 60 days. Leave it off on a shared device. <Link className="underline underline-offset-4" href="/cookies">Cookie policy</Link></>} />
      <FormMessage result={result} />
      {result && !result.ok && result.fields?.unconfirmed && <Button variant="secondary" className="w-full" loading={resend.pending} onClick={() => resend.run({ email: getValues("email") })}>Send a new confirmation email</Button>}
      <Button type="submit" loading={pending} className="w-full">Log in</Button>
      <Button variant="secondary" className="w-full" asChild><Link href="/guest">Continue as guest</Link></Button>
      <div className="flex justify-between text-[15px]"><Link className="text-soft underline underline-offset-4 hover:text-ink" href="/forgot-password">Forgot password?</Link><Link className="underline underline-offset-4" href="/signup">Create account</Link></div>
    </form>
  );
}
export function ForgotForm() {
  const { run, pending, result } = useAction(requestReset, { quiet: true });
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(emailSchema), defaultValues: { email: "" } });
  return (
    <form onSubmit={handleSubmit((v) => run(v))} noValidate className="space-y-5">
      <Field label="Email" error={errors.email?.message}>{(a) => <Input {...a} type="email" autoComplete="email" {...register("email")} />}</Field>
      <FormMessage result={result} />
      <Button type="submit" loading={pending} className="w-full">Send reset link</Button>
      <p className="text-center text-[15px]"><Link className="text-soft underline underline-offset-4 hover:text-ink" href="/login">Back to log in</Link></p>
    </form>
  );
}
export function PasswordForm({ onDone }: { onDone?: "dashboard" | "stay" }) {
  const router = useRouter();
  const [key, setKey] = useState(0);
  const { run, pending, result } = useAction(setPassword, { onSuccess: () => (onDone === "dashboard" ? router.push("/app/dashboard") : (reset(), setKey(key + 1))) });
  const form = useForm({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: "", confirm: "" } });
  const { register, handleSubmit, reset, formState: { errors } } = form;
  useServerErrors(form, result);
  return (
    <form key={key} onSubmit={handleSubmit((v) => run(v))} noValidate className="space-y-5">
      <Field label="New password" hint="At least 10 characters, with letters and numbers." error={errors.password?.message}>{(a) => <Input {...a} type="password" autoComplete="new-password" {...register("password")} />}</Field>
      <Field label="Repeat new password" error={errors.confirm?.message}>{(a) => <Input {...a} type="password" autoComplete="new-password" {...register("confirm")} />}</Field>
      {result && !result.ok && <FormMessage result={result} />}
      <Button type="submit" loading={pending}>Change password</Button>
    </form>
  );
}
