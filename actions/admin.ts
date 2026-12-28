"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, GENERIC, invalid, ok, type ActionResult } from "@/lib/action";
import { CATEGORIES, readingTime } from "@/lib/academy";
import { requireAdmin } from "@/lib/auth";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { logError } from "@/lib/telemetry";
import { TIERS } from "@/lib/products";
import { isDate } from "@/lib/training/dates";

/** Every admin write checks the role again and leaves an audit entry. */
async function audited(action: string, target: string, fn: () => Promise<unknown>, message: string): Promise<ActionResult> {
  const user = await requireAdmin();
  try {
    await must(admin().from("admin_audit_log").insert({ admin_id: user.id, action, target }));
    await fn();
  } catch (e) {
    if ((e as { code?: string }).code === "23505") return fail("That address is already used by another article.", { slug: "Already in use." });
    await logError(`admin:${action}`, e);
    return fail(GENERIC);
  }
  revalidatePath("/", "layout");
  return ok(message);
}
const text = z.string().trim();
const articleSchema = z.object({
  id: z.uuid().nullable(), slug: text.regex(/^[a-z0-9-]{3,100}$/, "Use lower-case letters, numbers and hyphens."), title: text.min(3, "Enter a title.").max(160), description: text.min(10, "Enter a short description.").max(400),
  category: z.enum(CATEGORIES, { error: "Choose a category." }), content: text.min(50, "Write the article first.").max(60000), author: text.min(2, "Enter an author.").max(120), free_access: z.boolean(), published: z.boolean(),
  reviewed_at: text.refine((d) => !d || isDate(d), "Enter a valid date.").transform((d) => d || null), reviewed_by: text.max(160).transform((s) => s || null), related_slugs: text.transform((s) => s.split(",").map((x) => x.trim()).filter(Boolean)).pipe(z.array(z.string().regex(/^[a-z0-9-]{3,100}$/, "Check the related article addresses.")).max(6)),
}).refine((v) => !v.reviewed_at === !v.reviewed_by, { path: ["reviewed_by"], message: "Give both the reviewer and the date, or neither." });
export async function saveArticle(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const p = articleSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  const { id, ...v } = p.data, row = { ...v, reading_time: readingTime(v.content) };
  return audited(id ? "article_update" : "article_create", v.slug, () => id ? must(admin().from("academy_articles").update(row).eq("id", id)) : must(admin().from("academy_articles").insert(row)), v.published ? "Article saved and published." : "Draft saved.");
}
export async function deleteArticle(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return fail(GENERIC);
  const row = await must(admin().from("academy_articles").select("slug").eq("id", id).maybeSingle());
  if (!row) return fail("That article no longer exists.");
  return audited("article_delete", row.slug, () => must(admin().from("academy_articles").delete().eq("id", id)), "Article deleted.");
}
const euros = (label: string) => text.transform((s, ctx) => { if (!s) return null; const n = Number(s.replace(",", ".")); if (!Number.isFinite(n) || n < 0 || n > 1000) { ctx.addIssue({ code: "custom", message: `Enter ${label} in euros, such as 9.99.` }); return z.NEVER; } return Math.round(n * 100); });
const whole = (min: number, max: number) => text.transform((s, ctx) => { if (!s) return null; const n = Number(s); if (!Number.isInteger(n) || n < min || n > max) { ctx.addIssue({ code: "custom", message: `Enter a whole number from ${min} to ${max}.` }); return z.NEVER; } return n; });
const priceId = text.refine((s) => !s || /^price_\w+$/.test(s), "A Stripe price ID starts with price_.").transform((s) => s || null);
const productSchema = z.object({ tier: z.enum(TIERS), name: text.min(2).max(40), tagline: text.min(2).max(120), price_month_cents: euros("the price"), price_year_cents: euros("the price"), stripe_price_month: priceId, stripe_price_year: priceId, visible_plan_weeks: whole(1, 60), coach_messages_per_month: whole(0, 5000).transform((n) => n ?? 0), adaptive_training: z.boolean(), race_day_centre: z.boolean(), full_academy: z.boolean(), analytics_level: z.enum(["basic", "full", "advanced"]), features: text.transform((s) => s.split("\n").map((x) => x.trim()).filter(Boolean)).pipe(z.array(z.string().max(120)).min(1, "List at least one feature.").max(12)) });
export async function saveProduct(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const p = productSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  const { tier, ...row } = p.data;
  return audited("product_update", tier, () => must(admin().from("plan_products").update(row).eq("tier", tier)), "Product saved. Limits apply at once.");
}
export async function setFlag(key: string, enabled: boolean): Promise<ActionResult> {
  await requireAdmin();
  if (!/^[a-z0-9_]{2,60}$/.test(key) || typeof enabled !== "boolean") return fail(GENERIC);
  return audited(enabled ? "flag_on" : "flag_off", key, () => must(admin().from("feature_flags").update({ enabled }).eq("key", key)), `${key} is ${enabled ? "on" : "off"}.`);
}
export async function markRefunded(id: string): Promise<ActionResult> {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return fail(GENERIC);
  return audited("cancellation_refunded", id, () => must(admin().from("contract_cancellations").update({ refunded_at: new Date().toISOString() }).eq("id", id).is("refunded_at", null)), "Marked as refunded.");
}
export async function setSupportStatus(id: string, status: string): Promise<ActionResult> {
  await requireAdmin();
  const p = z.object({ id: z.uuid(), status: z.enum(["open", "in_progress", "closed"]) }).safeParse({ id, status });
  if (!p.success) return fail(GENERIC);
  return audited(`support_${p.data.status}`, id, () => must(admin().from("support_requests").update({ status: p.data.status }).eq("id", id)), "Status updated.");
}
