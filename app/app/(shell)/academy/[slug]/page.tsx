import { ArrowLeft, Lock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/academy/article-body";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/surface";
import { requireOnboarded } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { must } from "@/lib/services/profile";

export const metadata: Metadata = { title: "Academy" };
export default async function Page({ params }: PageProps<"/app/academy/[slug]">) {
  const { slug } = await params, { db } = await requireOnboarded();
  // The database decides who can read the body. The index only carries titles and descriptions.
  const [article, index] = await Promise.all([must(db.from("academy_articles").select("*").eq("slug", slug).maybeSingle()), must(db.rpc("academy_index"))]);
  const entry = index.find((a) => a.slug === slug);
  if (!entry) notFound();
  const related = (article?.related_slugs ?? []).map((s) => index.find((a) => a.slug === s)).filter((a) => a != null);
  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/app/academy" className="inline-flex min-h-11 items-center gap-2 text-[15px] text-soft hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Academy</Link>
      <header className="mt-2 mb-8 border-b pb-6"><p className="text-[15px] text-soft">{entry.category}</p><h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{entry.title}</h1><p className="mt-3 text-lg text-soft">{entry.description}</p>
        <p className="mt-4 text-sm text-soft">{entry.reading_time} min read{article && `. By ${article.author}`}. {article?.reviewed_at ? `Last reviewed ${formatDate(article.reviewed_at, "long")}${article.reviewed_by ? ` by ${article.reviewed_by}` : ""}.` : article ? "Awaiting review by a qualified professional." : ""}</p></header>
      {article ? <><ArticleBody content={article.content} /><p className="mt-10 max-w-[68ch] border-t pt-5 text-sm text-soft">General information, not medical advice. Speak to a doctor, physiotherapist or sports dietitian about your own situation.</p></>
        : <EmptyState icon={Lock} title="This article is part of Premium" action={<Button asChild><Link href="/app/subscription">See plans</Link></Button>}>Premium includes the complete Academy, your full training plan and the AI coach.</EmptyState>}
      {related.length > 0 && <aside className="mt-10"><h2 className="mb-2 text-lg font-semibold">Read next</h2><ul className="divide-y border-y">{related.map((r) => <li key={r.slug}><Link href={`/app/academy/${r.slug}`} className="block py-3.5 hover:text-lime"><span className="font-medium">{r.title}</span><span className="block text-[15px] text-soft">{r.description}</span></Link></li>)}</ul></aside>}
    </article>
  );
}
