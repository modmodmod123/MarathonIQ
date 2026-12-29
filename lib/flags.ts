import "server-only";
import { cache } from "react";
import { admin } from "@/lib/supabase/admin";
export type Flag = "coach" | "checkout" | "whoop" | "garmin" | "polar" | "signup" | "instant_signup";
/** Operational switches from the admin area. A failed lookup counts as off. */
export const flag = cache(async (key: Flag) => (await admin().from("feature_flags").select("enabled").eq("key", key).maybeSingle()).data?.enabled ?? false);
