import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/env";
import { sessionCookie, STAY_COOKIE } from "@/lib/supabase/cookies";
import type { Database } from "@/types/database";

/** Acts as the signed-in runner. Row Level Security applies to everything it does. `keep` is the choice made while logging in. */
export async function createClient(keep?: boolean) {
  const store = await cookies(), stay = keep ?? store.has(STAY_COOKIE);
  return createServerClient<Database>(env.supabaseUrl, env.supabaseKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (items) => {
        try { items.forEach(({ name, value, options }) => store.set(name, value, sessionCookie(value, options, stay))); } catch { /* Server Components cannot write cookies; proxy.ts refreshes them. */ }
      },
    },
  });
}
