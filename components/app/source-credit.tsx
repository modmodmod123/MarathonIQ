import { cn } from "@/lib/cn";
import { must } from "@/lib/services/profile";
import { createClient } from "@/lib/supabase/server";

/** Garmin and Polar ask to be credited wherever their data shapes what a page shows. Nothing appears without such data. */
export async function SourceCredit({ className }: { className?: string }) {
  const rows = await must((await createClient()).from("integrations").select("provider").in("provider", ["garmin", "polar"]).not("last_sync_at", "is", null));
  if (!rows.length) return null;
  const has = (p: string) => rows.some((r) => r.provider === p);
  return <p className={cn("text-sm text-soft", className)}>{[has("garmin") && "Insights derived in part from Garmin device-sourced data.", has("polar") && "Includes data from Polar Flow."].filter(Boolean).join(" ")}</p>;
}
