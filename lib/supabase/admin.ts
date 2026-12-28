import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import type { Database } from "@/types/database";

let client: ReturnType<typeof make> | null = null;
const make = () => createClient<Database>(env.supabaseUrl, env.supabaseSecret, { auth: { persistSession: false, autoRefreshToken: false } });
/** Bypasses Row Level Security. Use only after the caller has been authorised, and always filter by user_id. */
export const admin = () => (client ??= make());
