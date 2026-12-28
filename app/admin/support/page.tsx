import type { Metadata } from "next";
import { SupportStatus } from "@/components/admin/forms";
import { Card, PageHeader, Tag } from "@/components/ui/surface";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Support" };
export default async function Page() {
  const user = await requireAdmin(), rows = await must(admin().from("support_requests").select("*").order("created_at", { ascending: false }).limit(200));
  // These messages can contain personal information, so opening them is recorded.
  if (rows.length) await must(admin().from("admin_audit_log").insert({ admin_id: user.id, action: "support_view", target: `${rows.length} requests` }));
  const order = { open: 0, in_progress: 1, closed: 2 } as Record<string, number>;
  return <><PageHeader title="Support requests" description="Sent through the contact page. Reply by email, then update the status." />
    {!rows.length ? <p className="text-soft">No requests yet.</p> : <ul className="space-y-4">{rows.sort((a, b) => order[a.status] - order[b.status]).map((r) => <li key={r.id}><Card><div className="flex flex-wrap items-start justify-between gap-4"><div><p className="flex items-center gap-2 font-semibold">{r.name}<Tag>{r.topic}</Tag></p><p className="text-[15px] text-soft"><a className="underline underline-offset-4" href={`mailto:${r.email}`}>{r.email}</a>, {formatDate(r.created_at, "medium")}</p></div><SupportStatus id={r.id} status={r.status} /></div><p className="mt-4 max-w-prose text-[15px] whitespace-pre-line">{r.message}</p></Card></li>)}</ul>}</>;
}
