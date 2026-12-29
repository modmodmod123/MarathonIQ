import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { sync } from "@/lib/integrations/service";
import type { ProviderId } from "@/lib/integrations/providers";
import { dailyRefresh } from "@/lib/services/notifications";
import { eraseStaleGuests } from "@/lib/services/account";
import { retryContracts } from "@/lib/services/contracts";
import { must } from "@/lib/services/profile";
import type { Ctx } from "@/lib/services/training";
import { admin } from "@/lib/supabase/admin";
import { logError } from "@/lib/telemetry";
import { todayIn } from "@/lib/training/dates";

export const maxDuration = 300;
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/** Once a day: sync devices, refresh suggestions and notifications, and delete data past its retention period. */
export async function GET(request: NextRequest) {
  if (!env.cronSecret || !same(request.headers.get("authorization") ?? "", `Bearer ${env.cronSecret}`)) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const db = admin(), started = Date.now(), out = { synced: 0, refreshed: 0, failed: 0, complete: true };
  const run = async <T>(items: T[], scope: string, fn: (t: T) => Promise<unknown>, key: "synced" | "refreshed") => {
    for (let n = 0; n < items.length; n += 5) {
      if (Date.now() - started > 270_000) { out.complete = false; return; }
      await Promise.all(items.slice(n, n + 5).map(async (t) => { try { await fn(t); out[key]++; } catch (e) { out.failed++; await logError(scope, e); } }));
    }
  };
  await must(db.rpc("purge_expired_data"));
  try { await retryContracts(); } catch (e) { await logError("cron_contracts", e); }
  try { await eraseStaleGuests(); } catch (e) { await logError("cron_guests", e); }
  const linked = await must(db.from("integrations").select("user_id, provider").in("connection_status", ["connected", "error"]).limit(5000));
  await run(linked, "cron_sync", (i) => sync(i.user_id, i.provider as ProviderId), "synced");
  const plans = await must(db.from("training_plans").select("user_id").eq("status", "active").limit(20000));
  const products = await must(db.from("plan_products").select("*"));
  await run(plans, "cron_refresh", async ({ user_id }) => {
    const [profile, tier] = await Promise.all([must(db.from("profiles").select("*").eq("user_id", user_id).single()), must(db.rpc("current_tier", { p_user: user_id }))]);
    const ctx: Ctx = { db, user: { id: user_id, email: "", guest: false }, profile, units: profile.preferred_units as "metric", today: todayIn(profile.timezone), limits: products.find((p) => p.tier === tier)! };
    await dailyRefresh(ctx);
  }, "refreshed");
  return NextResponse.json(out);
}
