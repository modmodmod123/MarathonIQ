import type { Metadata } from "next";
import { MarkRefunded, SupportStatus } from "@/components/admin/forms";
import { Card, PageHeader, Tag } from "@/components/ui/surface";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { refundDue } from "@/lib/services/contracts";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Support" };
export default async function Page() {
  const user = await requireAdmin(), [rows, refunds] = await Promise.all([must(admin().from("support_requests").select("*").order("created_at", { ascending: false }).limit(200)), must(admin().from("contract_cancellations").select("*").is("refunded_at", null).order("submitted_at"))]);
  // These messages can contain personal information, so opening them is recorded.
  if (rows.length + refunds.length) await must(admin().from("admin_audit_log").insert({ admin_id: user.id, action: "support_view", target: `${rows.length} requests, ${refunds.length} refunds due` }));
  const order = { open: 0, in_progress: 1, closed: 2 } as Record<string, number>;
  return <><PageHeader title="Support requests" description="Sent through the contact page. Reply by email, then update the status." />
    {refunds.length > 0 && <section className="mb-12"><h2 className="title text-xl">Refunds due</h2><p className="mt-1 mb-4 max-w-prose text-[15px] text-soft">These customers cancelled within 14 days. Refund everything they paid for this contract in Stripe before the date shown. A full refund there clears the entry by itself.</p><ul className="divide-y border-y">{refunds.map((c) => <li key={c.id} className="flex flex-wrap items-center justify-between gap-4 py-4"><div className="text-[15px]"><p className="font-semibold">{c.name}, {c.contract}</p><p className="text-soft">Refund by {formatDate(refundDue(c).toISOString(), "long")}. Stripe customer {c.stripe_customer_id}. {!c.billing_stopped_at && "Billing has not been stopped yet: cancel the subscription in Stripe. "}{!c.acknowledged_at && "The confirmation email has not been sent yet."}</p></div><MarkRefunded id={c.id} /></li>)}</ul></section>}
    {!rows.length ? <p className="text-soft">No requests yet.</p> : <ul className="space-y-4">{rows.sort((a, b) => order[a.status] - order[b.status]).map((r) => <li key={r.id}><Card><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="flex items-center gap-2 font-semibold">{r.name}<Tag>{r.topic}</Tag></p><p className="text-[15px] text-soft"><a className="underline underline-offset-4" href={`mailto:${r.email}`}>{r.email}</a>, {formatDate(r.created_at, "medium")}</p></div><SupportStatus id={r.id} status={r.status} /></div><p className="mt-4 max-w-prose text-[15px] whitespace-pre-line">{r.message}</p></Card></li>)}</ul>}</>;
}
