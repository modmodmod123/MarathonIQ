"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { sendMessage } from "@/actions/contact";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { Notice } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { contactSchema, TOPICS } from "@/lib/validation/contact";

export function ContactForm({ email }: { email: string }) {
  const form = useForm({ resolver: zodResolver(contactSchema), defaultValues: { name: "", email, topic: "support" as const, message: "", website: "" } }), send = useAction(sendMessage, { quiet: true }), e = form.formState.errors;
  if (send.result?.ok) return <Notice role="status" tone="success" title="Message sent">{send.result.message}</Notice>;
  return (
    <form noValidate className="space-y-5" onSubmit={form.handleSubmit((v) => send.run(v))}>
      <div className="grid items-start gap-5 sm:grid-cols-2"><Field label="Name" error={e.name?.message}>{(a) => <Input {...a} autoComplete="name" {...form.register("name")} />}</Field><Field label="Email" error={e.email?.message}>{(a) => <Input {...a} type="email" autoComplete="email" {...form.register("email")} />}</Field></div>
      <Field label="Topic" error={e.topic?.message}>{(a) => <Select {...a} {...form.register("topic")}>{Object.entries(TOPICS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select>}</Field>
      <Field label="Message" hint="Please leave out medical details." error={e.message?.message}>{(a) => <Textarea {...a} className="min-h-40" {...form.register("message")} />}</Field>
      <div className="hidden" aria-hidden><label>Website<input tabIndex={-1} autoComplete="off" {...form.register("website")} /></label></div>
      <p className="text-sm text-soft">We use your name, email address and message only to answer you, and delete them 24 months after we close your request. See the <Link className="underline underline-offset-4" href="/privacy">privacy policy</Link>.</p>
      {send.result && !send.result.ok && <FormMessage result={send.result} />}
      <Button type="submit" loading={send.pending}>Send message</Button>
    </form>
  );
}
