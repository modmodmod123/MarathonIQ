import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeader, Tag } from "@/components/ui/surface";
import { requireAdmin } from "@/lib/auth";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Articles" };
export default async function Page() {
  await requireAdmin();
  const rows = await must(admin().from("academy_articles").select("id, slug, title, category, published, free_access, reviewed_at").order("category").order("title"));
  return <><PageHeader title="Articles" description={`${rows.filter((r) => !r.reviewed_at).length} of ${rows.length} are waiting for a qualified reviewer.`}><Button asChild><Link href="/admin/articles/new">New article</Link></Button></PageHeader>
    <ul className="divide-y border-y">{rows.map((r) => <li key={r.id} className="relative flex flex-wrap items-center justify-between gap-3 py-3.5 hover:bg-surface"><div><Link href={`/admin/articles/${r.slug}`} className="font-medium after:absolute after:inset-0">{r.title}</Link><p className="text-sm text-soft">{r.category}</p></div><p className="flex gap-1.5"><Tag tone={r.published ? "success" : "neutral"}>{r.published ? "Published" : "Draft"}</Tag>{r.free_access && <Tag>Free</Tag>}<Tag tone={r.reviewed_at ? "success" : "warning"}>{r.reviewed_at ? "Reviewed" : "Not reviewed"}</Tag></p></li>)}</ul></>;
}
