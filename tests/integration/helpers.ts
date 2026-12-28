import { createClient } from "@supabase/supabase-js";
import { must, saveStep } from "@/lib/services/profile";
import type { Ctx } from "@/lib/services/training";
import { admin } from "@/lib/supabase/admin";
import { addDays, todayIn } from "@/lib/training/dates";
import type { Tier } from "@/lib/products";
import type { Database } from "@/types/database";

export const TODAY = todayIn("Europe/Dublin");
const created: string[] = [];
export const anon = () => createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });

/** A confirmed account with a client that is limited by Row Level Security, exactly like the app's. */
export async function newRunner(tier: Tier = "free"): Promise<Ctx> {
  const email = `it-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`, password = "marathon2027";
  const { data, error } = await admin().auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { first_name: "Test", country: "IE", timezone: "Europe/Dublin", terms: true } });
  if (error) throw error;
  const id = data.user.id, db = anon();
  created.push(id);
  const signIn = await db.auth.signInWithPassword({ email, password });
  if (signIn.error) throw signIn.error;
  if (tier !== "free") await must(admin().from("subscriptions").update({ plan_type: tier, status: "active" }).eq("user_id", id));
  return reload({ db, user: { id, email } } as Ctx);
}
/** Profile and entitlements as the app would load them now. */
export async function reload(c: Pick<Ctx, "db" | "user">): Promise<Ctx> {
  const profile = await must(c.db.from("profiles").select("*").eq("user_id", c.user.id).single()), tier = await must(c.db.rpc("current_tier", { p_user: c.user.id }));
  return { ...c, profile, today: TODAY, units: "metric", limits: await must(c.db.from("plan_products").select("*").eq("tier", tier).single()) } as Ctx;
}
export async function onboarded(tier: Tier = "free", health = true): Promise<Ctx> {
  const c = await newRunner(tier);
  await saveStep(c, "personal", { first_name: "Test", date_of_birth: "1988-04-12", height: null, weight: 64, body_fat: null, sex_information: null, gender_information: null, health_consent: health });
  const none = { time: null, date: null };
  await saveStep(c, "background", { experience_level: "intermediate", years_running: 5, marathons_completed: 1, runs_per_week: 4, weekly_distance: 38, longest_run: 15, typical_pace: 345, races: { "5k": none, "10k": { time: 3150, date: addDays(TODAY, -60) }, half: none, marathon: none } } as never);
  await saveStep(c, "recovery", { sleep_duration: 7.5, sleep_quality: 4, training_fatigue: 2, current_limitation: "none", limitation_notes: null, injury_history: "Old calf strain", recovery_preferences: [] } as never);
  await saveStep(c, "availability", { available_days: [0, 1, 2, 3, 4, 5, 6], long_run_day: 6, session_minutes: 75, long_run_minutes: 210, schedule_constraints: null, strength_access: "none", environment: "outdoor" } as never);
  await saveStep(c, "goal", { race_name: "Test Marathon", race_location: null, race_date: addDays(TODAY, 112), first_marathon: false, goal_type: "finish", target_time: null, programme_duration: 16, intensity_preference: "balanced" } as never);
  await must(admin().from("profiles").update({ onboarding_completed: true }).eq("user_id", c.user.id));
  return reload(c);
}
export async function cleanUp() { for (const id of created.splice(0)) await admin().auth.admin.deleteUser(id); }
