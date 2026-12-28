"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fail, GENERIC, invalid, ok, type ActionResult } from "@/lib/action";
import { requireRunner } from "@/lib/auth";
import { disconnectAll } from "@/lib/integrations/service";
import { cancelForDeletion } from "@/lib/integrations/stripe";
import { cancelContract } from "@/lib/services/contracts";
import { eraseHealthData, must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { allowed, logError } from "@/lib/telemetry";
import { CONSENT_VERSION } from "@/lib/validation/auth";

const refresh = () => revalidatePath("/app", "layout");
export async function markNotificationsRead(): Promise<ActionResult> {
  const { db, user } = await requireRunner();
  await must(db.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null));
  refresh();
  return ok();
}
const prefsSchema = z.object({ upcoming_workout: z.boolean(), missed_workout: z.boolean(), weekly_summary: z.boolean(), checkin_reminder: z.boolean(), recommendation: z.boolean(), race_countdown: z.boolean() });
export async function saveNotificationPrefs(input: unknown): Promise<ActionResult> {
  const { db, user } = await requireRunner(), p = prefsSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  await must(db.from("notification_preferences").upsert({ user_id: user.id, ...p.data }));
  refresh();
  return ok("Notification settings saved.");
}
export async function saveUnits(input: unknown): Promise<ActionResult> {
  const { db, user } = await requireRunner(), p = z.object({ preferred_units: z.enum(["metric", "imperial"]), timezone: z.string().min(1).max(64).refine((t) => { try { new Intl.DateTimeFormat("en", { timeZone: t }); return true; } catch { return false; } }, "Choose a valid time zone.") }).safeParse(input);
  if (!p.success) return invalid(p.error);
  await must(db.from("profiles").update(p.data).eq("user_id", user.id));
  refresh();
  return ok("Saved.");
}
export async function setConsent(type: "marketing" | "ai_coach" | "health_data", granted: boolean): Promise<ActionResult> {
  const runner = await requireRunner(), { db, user } = runner;
  if (!["marketing", "ai_coach", "health_data"].includes(type) || typeof granted !== "boolean") return fail(GENERIC);
  await must(db.from("user_consents").upsert({ user_id: user.id, consent_type: type, granted, consent_version: CONSENT_VERSION }, { onConflict: "user_id,consent_type" }));
  if (type === "health_data" && !granted) await eraseHealthData(runner);
  if (type === "ai_coach" && !granted) await must(db.from("coach_conversations").delete().eq("user_id", user.id));
  refresh();
  return ok(type === "health_data" && !granted ? "Health personalisation is off and the data has been deleted." : type === "ai_coach" && !granted ? "The coach is off and your conversations have been deleted." : "Privacy choice saved.");
}
/** Deletes the login and, through cascading foreign keys, every row that belongs to it. */
export async function deleteAccount(input: unknown): Promise<ActionResult> {
  const { user, profile } = await requireRunner(), p = z.object({ password: z.string().min(1, "Enter your password."), confirm: z.string().trim().refine((s) => s.toUpperCase() === "DELETE", "Type DELETE to confirm.") }).safeParse(input);
  if (!p.success) return invalid(p.error);
  if (!(await allowed(`delete:${user.id}`, 5, 3600))) return fail("Too many attempts. Please wait an hour and try again.");
  const db = await createClient();
  const { error } = await db.auth.signInWithPassword({ email: user.email, password: p.data.password });
  if (error) return fail("Please check the highlighted fields.", { password: "That password is not correct." });
  try {
    // Leaving within the first 14 days counts as cancelling the contract, so the refund owed is recorded.
    await cancelContract(user, profile.first_name);
    await cancelForDeletion(user.id); // Never leave someone paying for an account that no longer exists.
    await disconnectAll(user.id);
    await must(admin().from("support_requests").delete().eq("user_id", user.id));
    const { error: failed } = await admin().auth.admin.deleteUser(user.id);
    if (failed) throw failed;
  } catch (e) {
    await logError("delete_account", e);
    return fail("We could not delete your account just now. Nothing was removed. Please try again, or contact us and we will do it for you.");
  }
  await db.auth.signOut({ scope: "local" });
  redirect("/?deleted=1");
}
export async function deleteConversation(id: string): Promise<ActionResult> {
  const { db, user } = await requireRunner();
  if (!z.uuid().safeParse(id).success) return fail(GENERIC);
  await must(db.from("coach_conversations").delete().eq("id", id).eq("user_id", user.id));
  revalidatePath("/app/coach");
  return ok("Conversation deleted.");
}
