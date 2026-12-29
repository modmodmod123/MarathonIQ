"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { fail, GENERIC, invalid, ok, type ActionResult } from "@/lib/action";
import { getUserId, requireOnboarded } from "@/lib/auth";
import { env } from "@/lib/env";
import { flag } from "@/lib/flags";
import { guestEmail } from "@/lib/services/account";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { cookieBase, STAY_COOKIE, STAY_SECONDS } from "@/lib/supabase/cookies";
import { createClient } from "@/lib/supabase/server";
import { allowed, clientIp, logError } from "@/lib/telemetry";
import { CONSENT_VERSION, guestSchema, keepSchema } from "@/lib/validation/auth";

const SLOW = "Too many attempts. Please wait a while and try again.";

/** Starts without an email address or password. The login cookie is the only way back, so it always outlasts the browser session. */
export async function startAsGuest(input: unknown): Promise<ActionResult> {
  const p = guestSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  if (await getUserId()) redirect("/app/dashboard");
  if (!(await allowed(`guest:${await clientIp()}`, 10, 3600))) return fail(SLOW);
  if (!(await flag("signup"))) return fail("New accounts are paused for the moment. Please try again soon.");
  const email = guestEmail(), password = randomBytes(32).toString("base64url");
  const { error } = await admin().auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { guest: true }, user_metadata: { ...p.data, first_name: "Guest", marketing: false, consent_version: CONSENT_VERSION } });
  if (error) { await logError("guest", error); return fail(GENERIC); }
  const login = await (await createClient(true)).auth.signInWithPassword({ email, password });
  if (login.error) { await logError("guest", login.error); return fail(GENERIC); }
  (await cookies()).set(STAY_COOKIE, "1", { ...cookieBase, maxAge: STAY_SECONDS });
  redirect("/app/onboarding");
}

/** Turns the guest into an account with the same id, so everything they entered stays where it is. */
export async function keepPlan(input: unknown): Promise<ActionResult> {
  const { user, db: own } = await requireOnboarded(), p = keepSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  if (!user.guest) redirect("/app/dashboard");
  if (!(await allowed(`keep:${user.id}`, 10, 3600)) || !(await allowed(`signup:${await clientIp()}`, 10, 3600))) return fail(SLOW);
  const { email, password, first_name, marketing } = p.data, auth = admin().auth.admin, instant = await flag("instant_signup");
  const { error } = await auth.updateUserById(user.id, { email, password, email_confirm: true, app_metadata: { guest: false } });
  if (error?.code === "email_exists" || error?.code === "user_already_exists") return fail("This email cannot be used. If you already have an account, log in to it instead.", { email: "This email cannot be used for a new account." });
  if (error) { await logError("keep_plan", error); return fail(GENERIC); }
  await must(own.from("profiles").update({ first_name }).eq("user_id", user.id));
  await must(own.from("user_consents").upsert({ user_id: user.id, consent_type: "marketing", granted: marketing, consent_version: CONSENT_VERSION }, { onConflict: "user_id,consent_type" }));
  // Changing the password ends the guest's login, so start a new one.
  const db = await createClient(true), login = await db.auth.signInWithPassword({ email, password });
  if (login.error) { await logError("keep_plan", login.error); redirect("/login"); }
  revalidatePath("/app", "layout");
  if (instant) return ok();
  await must(admin().rpc("require_email_confirmation", { p_user: user.id }));
  const sent = await db.auth.resend({ type: "signup", email, options: { emailRedirectTo: `${env.siteUrl}/auth/confirm` } });
  if (sent.error) await logError("keep_plan", sent.error);
  return ok();
}
