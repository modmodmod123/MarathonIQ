import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleForm } from "@/components/admin/forms";
import { PageHeader } from "@/components/ui/surface";
import { requireAdmin } from "@/lib/auth";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Edit article" };
export default async function Page({ params }: PageProps<"/admin/articles/[slug]">) {
  await requireAdmin();
  const { slug } = await params, r = slug === "new" ? null : await must(admin().from("academy_articles").select("*").eq("slug", slug).maybeSingle());
  if (slug !== "new" && !r) notFound();
  return <><PageHeader title={r ? "Edit article" : "New article"} /><ArticleForm initial={{ id: r?.id ?? null, slug: r?.slug ?? "", title: r?.title ?? "", description: r?.description ?? "", category: r?.category ?? "", content: r?.content ?? "", author: r?.author ?? "Marathon IQ editorial", free_access: r?.free_access ?? false, published: r?.published ?? false, reviewed_at: r?.reviewed_at ?? "", reviewed_by: r?.reviewed_by ?? "", related_slugs: r?.related_slugs.join(", ") ?? "" }} /></>;
}
