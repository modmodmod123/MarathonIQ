import { Lock, SearchX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/form";
import { EmptyState, PageHeader } from "@/components/ui/surface";
import { CATEGORIES } from "@/lib/academy";
import { requireOnboarded } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { must } from "@/lib/services/profile";

export const metadata: Metadata = { title: "Academy" };
export default async function Page({ searchParams }: PageProps<"/app/academy">) {
  const { db, limits } = await requireOnboarded(), q = await searchParams, all = await must(db.rpc("academy_index"));
  const category = typeof q.category === "string" ? q.category : null, search = typeof q.q === "string" ? q.q.trim().slice(0, 80) : "", order = (c: string) => { const n = CATEGORIES.indexOf(c as (typeof CATEGORIES)[number]); return n < 0 ? 99 : n; };
  const found = all.filter((a) => (!category || a.category === category) && (!search || `${a.title} ${a.description} ${a.category}`.toLowerCase().includes(search.toLowerCase())));
  const groups = [...new Set(found.map((a) => a.category))].sort((a, b) => order(a) - order(b)), topics = [...new Set(all.map((a) => a.category))].sort((a, b) => order(a) - order(b));
  return (
    <>
      <PageHeader title="Academy" description="Short, practical reading on training, racing and looking after yourself." />
      <form role="search" className="mb-8 flex max-w-md gap-2"><Input name="q" type="search" defaultValue={search} placeholder="Search articles" aria-label="Search articles" /><Button type="submit" variant="secondary">Search</Button></form>
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Topics" className="min-w-0"><ul className="-mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:block lg:space-y-0.5 lg:px-0">{[null, ...topics].map((t) => <li key={t ?? "all"} className="shrink-0"><Link href={t ? `/app/academy?category=${encodeURIComponent(t)}` : "/app/academy"} aria-current={t === category ? "page" : undefined} className={cn("flex min-h-10 items-center rounded-md px-3 text-[15px]", t === category ? "bg-elevated font-medium" : "text-soft hover:text-ink")}>{t ?? "All topics"}</Link></li>)}</ul></nav>
        <div className="space-y-10">
          {!found.length && <EmptyState icon={SearchX} title="No articles found" action={<Button variant="secondary" size="sm" asChild><Link href="/app/academy">Show all articles</Link></Button>}>Try a different word or topic.</EmptyState>}
          {groups.map((g) => <section key={g}><h2 className="mb-2 text-lg font-semibold">{g}</h2><ul className="divide-y border-y">{found.filter((a) => a.category === g).map((a) => { const locked = !a.free_access && !limits.full_academy; return <li key={a.slug} className="relative flex items-start justify-between gap-6 py-4 hover:bg-surface"><div><Link href={`/app/academy/${a.slug}`} className="font-medium after:absolute after:inset-0">{a.title}</Link><p className="mt-0.5 text-[15px] text-soft">{a.description}</p></div><p className="flex shrink-0 items-center gap-2 pt-0.5 text-sm text-soft">{locked && <Lock className="size-4" aria-label="Part of Premium" />}{a.reading_time} min</p></li>; })}</ul></section>)}
        </div>
      </div>
    </>
  );
}
