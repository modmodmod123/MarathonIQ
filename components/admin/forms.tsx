"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { deleteArticle, markRefunded, saveArticle, saveProduct, setFlag, setSupportStatus } from "@/actions/admin";
import { ArticleBody } from "@/components/academy/article-body";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormMessage, Input, Select, Textarea } from "@/components/ui/form";
import { Confirm } from "@/components/ui/overlay";
import { Card } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { CATEGORIES } from "@/lib/academy";
import { cn } from "@/lib/cn";

const NAV = [["/admin", "Overview"], ["/admin/articles", "Articles"], ["/admin/products", "Products"], ["/admin/support", "Support"], ["/admin/system", "System"]] as const;
export function AdminNav() { const path = usePathname(); return <nav aria-label="Admin" className="-mx-4 flex gap-1 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">{NAV.map(([href, label]) => { const on = href === "/admin" ? path === href : path.startsWith(href); return <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cn("-mb-px flex h-11 items-center border-b-2 px-3 text-[15px] font-medium", on ? "border-brand" : "border-transparent text-soft hover:text-ink")}>{label}</Link>; })}</nav>; }

export interface ArticleValues { id: string | null; slug: string; title: string; description: string; category: string; content: string; author: string; free_access: boolean; published: boolean; reviewed_at: string; reviewed_by: string; related_slugs: string }
export function ArticleForm({ initial }: { initial: ArticleValues }) {
  const router = useRouter(), [v, setV] = useState(initial), [preview, setPreview] = useState(false), save = useAction(saveArticle, { onSuccess: () => { router.push("/admin/articles"); router.refresh(); } }), del = useAction(deleteArticle, { onSuccess: () => { router.push("/admin/articles"); router.refresh(); } });
  const e = save.result && !save.result.ok ? save.result.fields ?? {} : {}, on = (k: keyof ArticleValues) => (x: { target: { value: string } }) => setV({ ...v, [k]: x.target.value });
  return (
    <form noValidate className="space-y-5" onSubmit={(x) => { x.preventDefault(); save.run(v); }}>
      <div className="grid items-start gap-5 sm:grid-cols-2">
        <Field label="Title" error={e.title}>{(a) => <Input {...a} value={v.title} onChange={on("title")} />}</Field><Field label="Address" hint="Shown in the link, such as easy-running" error={e.slug}>{(a) => <Input {...a} value={v.slug} onChange={on("slug")} />}</Field>
        <Field label="Category" error={e.category}>{(a) => <Select {...a} value={v.category} onChange={on("category")}><option value="">Choose</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>}</Field><Field label="Author" error={e.author}>{(a) => <Input {...a} value={v.author} onChange={on("author")} />}</Field>
        <Field label="Description" error={e.description} className="sm:col-span-2">{(a) => <Textarea {...a} className="min-h-16" value={v.description} onChange={on("description")} />}</Field>
      </div>
      <div><div className="mb-2 flex justify-end"><Button variant="ghost" size="sm" aria-pressed={preview} onClick={() => setPreview(!preview)}>{preview ? "Edit text" : "Preview"}</Button></div>
        {preview ? <Card><ArticleBody content={v.content} /></Card> : <Field label="Article" hint="Use ## for headings, - for lists, **bold** and [link text](https://…). Separate blocks with a blank line." error={e.content}>{(a) => <Textarea {...a} className="min-h-[480px] font-mono text-[15px]" value={v.content} onChange={on("content")} />}</Field>}</div>
      <div className="grid items-start gap-5 sm:grid-cols-3"><Field label="Reviewed by" optional hint="Only a real, qualified reviewer." error={e.reviewed_by}>{(a) => <Input {...a} value={v.reviewed_by} onChange={on("reviewed_by")} />}</Field><Field label="Review date" optional error={e.reviewed_at}>{(a) => <Input {...a} type="date" value={v.reviewed_at} onChange={on("reviewed_at")} />}</Field><Field label="Related articles" optional hint="Addresses, separated by commas." error={e.related_slugs}>{(a) => <Input {...a} value={v.related_slugs} onChange={on("related_slugs")} />}</Field></div>
      <div><Checkbox label="Free for everyone" checked={v.free_access} onChange={(x) => setV({ ...v, free_access: x.target.checked })} /><Checkbox label="Published" checked={v.published} onChange={(x) => setV({ ...v, published: x.target.checked })} /></div>
      {save.result && !save.result.ok && <FormMessage result={save.result} />}
      <div className="flex justify-between"><Button type="submit" loading={save.pending}>Save article</Button>{v.id && <Confirm trigger={<Button variant="danger" loading={del.pending}>Delete</Button>} title="Delete this article?" description="It disappears for all runners. To hide it for now, clear Published instead." confirmLabel="Delete" danger onConfirm={() => del.run(v.id!)} />}</div>
    </form>
  );
}
export interface ProductValues { tier: string; name: string; tagline: string; price_month_cents: string; price_year_cents: string; stripe_price_month: string; stripe_price_year: string; visible_plan_weeks: string; coach_messages_per_month: string; adaptive_training: boolean; race_day_centre: boolean; full_academy: boolean; analytics_level: string; features: string }
export function ProductForm({ initial }: { initial: ProductValues }) {
  const router = useRouter(), [v, setV] = useState(initial), save = useAction(saveProduct, { onSuccess: () => router.refresh() }), e = save.result && !save.result.ok ? save.result.fields ?? {} : {};
  const field = (k: keyof ProductValues, label: string, hint?: string) => <Field label={label} hint={hint} error={e[k]}>{(a) => <Input {...a} value={v[k] as string} onChange={(x) => setV({ ...v, [k]: x.target.value })} />}</Field>;
  const check = (k: "adaptive_training" | "race_day_centre" | "full_academy", label: string) => <Checkbox label={label} checked={v[k]} onChange={(x) => setV({ ...v, [k]: x.target.checked })} />;
  return (
    <Card aria-label={v.name}><form noValidate onSubmit={(x) => { x.preventDefault(); save.run(v); }}><h2 className="mb-5 title text-xl">{initial.name}</h2>
      <div className="grid items-start gap-5 sm:grid-cols-2">{field("name", "Name")}{field("tagline", "Tagline")}{field("price_month_cents", "Monthly price, €", "Display only. Stripe charges the price ID below.")}{field("price_year_cents", "Yearly price, €", "Blank if not offered")}{field("stripe_price_month", "Stripe monthly price ID")}{field("stripe_price_year", "Stripe yearly price ID")}{field("visible_plan_weeks", "Plan weeks visible", "Blank for the whole plan")}{field("coach_messages_per_month", "Coach messages a month")}
        <Field label="Analytics">{(a) => <Select {...a} value={v.analytics_level} onChange={(x) => setV({ ...v, analytics_level: x.target.value })}><option value="basic">Basic</option><option value="full">Full</option><option value="advanced">Advanced</option></Select>}</Field><div className="sm:pt-5">{check("adaptive_training", "Adaptive training")}{check("race_day_centre", "Race-day centre")}{check("full_academy", "Complete Academy")}</div>
        <Field label="Feature list" hint="One per line, shown on the pricing page." error={e.features} className="sm:col-span-2">{(a) => <Textarea {...a} className="min-h-40" value={v.features} onChange={(x) => setV({ ...v, features: x.target.value })} />}</Field></div>
      <Button type="submit" className="mt-5" loading={save.pending}>Save {initial.name}</Button></form></Card>
  );
}
export function FlagToggle({ name, enabled }: { name: string; enabled: boolean }) { const router = useRouter(), act = useAction(setFlag, { onSuccess: () => router.refresh() }); return <Button variant={enabled ? "secondary" : "primary"} size="sm" loading={act.pending} aria-label={`Turn ${enabled ? "off" : "on"} ${name}`} onClick={() => act.run(name, !enabled)}>Turn {enabled ? "off" : "on"}</Button>; }
export function MarkRefunded({ id }: { id: string }) { const router = useRouter(), act = useAction(markRefunded, { onSuccess: () => router.refresh() }); return <Button size="sm" variant="secondary" loading={act.pending} onClick={() => act.run(id)}>Mark as refunded</Button>; }
export function SupportStatus({ id, status }: { id: string; status: string }) { const router = useRouter(), act = useAction(setSupportStatus, { onSuccess: () => router.refresh() }); return <Select aria-label="Status" className="w-40" disabled={act.pending} value={status} onChange={(e) => act.run(id, e.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="closed">Closed</option></Select>; }
