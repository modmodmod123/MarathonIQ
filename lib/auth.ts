import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { todayIn } from "@/lib/training/dates";
import type { Tier } from "@/lib/products";
import type { Units } from "@/lib/units";

export const getUserId = cache(async () => {
  const { data } = await (await createClient()).auth.getClaims();
  if (!data?.claims) return null;
  const guest = data.claims.app_metadata?.guest === true; // Only the server can set this. A guest's address is made up, so nothing gets to see it.
  return { id: data.claims.sub, guest, email: guest ? "" : (data.claims.email as string | undefined) ?? "" };
});

/** Verified user, profile and entitlements for this request. Every page and action under /app starts here. */
export const requireRunner = cache(async () => {
  const user = await getUserId();
  if (!user) redirect("/login");
  const db = await createClient();
  const [profile, tier] = await Promise.all([
    db.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
    db.rpc("current_tier", { p_user: user.id }),
  ]);
  if (profile.error || tier.error) throw new Error("Could not load your account.");
  // A valid token for an account that has since been deleted.
  if (!profile.data) redirect("/auth/signout");
  const { data: product, error } = await db.from("plan_products").select("*").eq("tier", tier.data).single();
  if (error) throw new Error("Could not load your plan.");
  return { user, db, profile: profile.data, tier: tier.data as Tier, limits: product, units: profile.data.preferred_units as Units, today: todayIn(profile.data.timezone) };
});
export type Runner = Awaited<ReturnType<typeof requireRunner>>;

/** For pages that need a finished profile. */
export async function requireOnboarded() {
  const runner = await requireRunner();
  if (!runner.profile.onboarding_completed) redirect("/app/onboarding");
  return runner;
}
export const requireAdmin = cache(async () => {
  const user = await getUserId();
  if (!user) redirect("/login");
  const { data } = await (await createClient()).rpc("is_admin");
  if (!data) notFound(); // Do not reveal that an admin area exists.
  return user;
});
