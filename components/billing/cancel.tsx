"use client";
import Link from "next/link";
import { useState } from "react";
import { sendCancellation } from "@/actions/billing";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input } from "@/components/ui/form";
import { Notice } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";

interface Done { sentAt: string; email: string; reference: string; emailed: boolean }
export function CancelContract({ done, name: first, email, contract, ordered, statement }: { done: Done | null; name: string; email: string; contract: string; ordered: string; statement: string }) {
  const [name, setName] = useState(first), send = useAction(sendCancellation, { quiet: true }), sent = done ?? (send.result?.ok ? send.result.data : null);
  if (sent) return (
    <Notice role="status" tone="success" title="Your contract is cancelled" action={<Button size="sm" variant="secondary" asChild><Link href="/app/subscription">Back to Subscription</Link></Button>}>
      We received this on {new Intl.DateTimeFormat("en-IE", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Dublin" }).format(new Date(sent.sentAt))} (Irish time). {sent.emailed ? `We have emailed a confirmation to ${sent.email}.` : `We will email a confirmation to ${sent.email}. It is taking longer than usual, but your cancellation already counts.`} You will not be charged again, and we will refund everything you paid under this contract within 14 days. Reference: {sent.reference}
    </Notice>
  );
  const error = send.result && !send.result.ok ? send.result : null;
  return (
    <form noValidate className="space-y-6" onSubmit={(e) => { e.preventDefault(); send.run({ name }); }}>
      <p className="max-w-prose text-soft">You will move to the Free plan straight away and get a full refund within 14 days. Your account and training history stay. You do not have to give a reason.</p>
      <dl className="divide-y border-y">{[["Your statement", statement], ["Contract", contract], ["Ordered on", ordered], ["Confirmation goes to", email]].map(([t, d]) => <div key={t} className="grid gap-1 py-3 sm:grid-cols-[180px_1fr] sm:gap-4"><dt className="text-soft">{t}</dt><dd className="font-semibold break-words">{d}</dd></div>)}</dl>
      <Field label="Your name" hint="Use the name you ordered with." error={error?.fields?.name}>{(a) => <Input {...a} autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
      {error && <FormMessage result={error} />}
      <div className="flex flex-wrap gap-3"><Button type="submit" variant="danger" loading={send.pending}>Confirm cancellation</Button><Button variant="ghost" asChild><Link href="/app/subscription">Keep my plan</Link></Button></div>
    </form>
  );
}
