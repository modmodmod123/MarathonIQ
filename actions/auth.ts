"use server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { fail, GENERIC, invalid, ok, type ActionResult } from "@/lib/action";
import { getUserId } from "@/lib/auth";
import { flag } from "@/lib/flags";
import { env } from "@/lib/env";
import { cookieBase, STAY_COOKIE, STAY_SECONDS } from "@/lib/supabase/cookies";
import { admin } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { allowed, logError } from "@/lib/telemetry";
import { CONSENT_VERSION, emailSchema, loginSchema, newPasswordSchema, safeNext, signupSchema } from "@/lib/validation/auth";

const ip = async () => (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
const SLOW = "Too many attempts. Please wait a few minutes and try again.";
type ErrorLike = { code?: string; status?: number };

export async function signUp(input: unknown): Promise<ActionResult<{ email: string }>> {
  const p = signupSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  if (!(await allowed(`signup:${await ip()}`, 10, 3600))) return fail(SLOW);
  const { email, password, ...meta } = p.data;
  if (!(await flag("signup"))) return fail("New accounts are paused for the moment. Please try again soon.");
  const db = await createClient();
  if (await flag("instant_signup")) return startNow(db, email, password, { ...meta, consent_version: CONSENT_VERSION });
  const { data, error } = await db.auth.signUp({ email, password, options: { data: { ...meta, consent_version: CONSENT_VERSION }, emailRedirectTo: `${env.siteUrl}/auth/confirm` } });
  if (error) {
    if (error.code === "weak_password") return fail("Please choose a stronger password.", { password: "Use at least 10 characters with letters and numbers." });
    // An existing address gets the same answer as a new one, so accounts cannot be discovered here.
    if (error.code !== "user_already_exists") { await logError("signup", error); return fail(error.status === 429 ? SLOW : GENERIC); }
  }
  if (data?.session) redirect("/app/onboarding");
  return ok(undefined, { email });
}
/** Sign-up without a confirmation email. An address that is taken cannot be hidden here, because a new one is logged in at once. */
async function startNow(db: Awaited<ReturnType<typeof createClient>>, email: string, password: string, meta: Record<string, unknown>): Promise<ActionResult<{ email: string }>> {
  const { error } = await admin().auth.admin.createUser({ email, password, user_metadata: meta, email_confirm: true });
  if (error?.code === "email_exists" || error?.code === "user_already_exists") return fail("You may already have an account with that email. Log in instead.", { email: "This email cannot be used for a new account." });
  if (error) { await logError("signup", error); return fail(error.status === 429 ? SLOW : GENERIC); }
  const login = await db.auth.signInWithPassword({ email, password });
  if (login.error) { await logError("signup", login.error); return fail("Your account is ready, but we could not log you in. Please log in with the password you just chose."); }
  redirect("/app/onboarding");
}
export async function resendConfirmation(input: unknown): Promise<ActionResult> {
  const p = emailSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  if (!(await allowed(`resend:${p.data.email}`, 3, 900))) return fail(SLOW);
  const { error } = await (await createClient()).auth.resend({ type: "signup", email: p.data.email, options: { emailRedirectTo: `${env.siteUrl}/auth/confirm` } });
  if (error) await logError("resend", error);
  // The same answer whether or not it was sent, so accounts cannot be discovered here.
  return ok("If that address is waiting for confirmation, a new email should arrive in a few minutes. If it does not, check your spam folder, or try again in an hour.");
}
export async function logIn(input: unknown, next?: string): Promise<ActionResult> {
  const p = loginSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  if (!(await allowed(`login:${await ip()}`, 30, 900)) || !(await allowed(`login:${p.data.email}`, 10, 900))) return fail(SLOW);
  const { email, password, stay } = p.data;
  const { error } = await (await createClient(stay)).auth.signInWithPassword({ email, password });
  if (error) {
    const e = error as ErrorLike;
    if (e.code === "email_not_confirmed") return fail("Please confirm your email first. Check your inbox for our link.", { unconfirmed: "1" });
    if (e.code === "invalid_credentials") return fail("That email and password do not match. Check them, or reset your password.");
    await logError("login", error);
    return fail(e.status === 429 ? SLOW : GENERIC);
  }
  const jar = await cookies();
  if (stay) jar.set(STAY_COOKIE, "1", { ...cookieBase, maxAge: STAY_SECONDS }); else jar.delete(STAY_COOKIE);
  redirect(safeNext(next));
}
export async function requestReset(input: unknown): Promise<ActionResult> {
  const p = emailSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  if (!(await allowed(`reset:${p.data.email}`, 3, 900))) return fail(SLOW);
  const { error } = await (await createClient()).auth.resetPasswordForEmail(p.data.email, { redirectTo: `${env.siteUrl}/auth/confirm?type=recovery` });
  if (error && error.status !== 429) await logError("reset", error);
  return ok("If there is an account for that address, we have sent a reset link. It expires in one hour.");
}
export async function setPassword(input: unknown): Promise<ActionResult> {
  const p = newPasswordSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  if (!(await getUserId())) return fail("This reset link has expired. Request a new one.");
  const { error } = await (await createClient()).auth.updateUser({ password: p.data.password });
  if (error) {
    if (error.code === "same_password") return fail("Choose a password you have not used before.", { password: "This is your current password." });
    if (error.code === "reauthentication_needed") return fail("For your security, sign out and use a new reset link to change your password.");
    await logError("set_password", error);
    return fail(GENERIC);
  }
  return ok("Your password has been changed.");
}
