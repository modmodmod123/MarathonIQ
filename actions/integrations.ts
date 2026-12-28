"use server";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, ok, type ActionResult } from "@/lib/action";
import { requireRunner } from "@/lib/auth";
import { checked, IMPORT_BATCH } from "@/lib/integrations/activity-file";
import { providerById, type ProviderId } from "@/lib/integrations/providers";
import { disconnect, storeImported, sync } from "@/lib/integrations/service";
import { must } from "@/lib/services/profile";
import { todayIn } from "@/lib/training/dates";
import { allowed, logError } from "@/lib/telemetry";

export async function syncProvider(id: string): Promise<ActionResult> {
  const { user } = await requireRunner(), p = providerById(id);
  if (p?.mode !== "oauth") return fail("This service cannot be synced.");
  if (!(await allowed(`sync:${user.id}`, 6, 3600))) return fail("You have synced several times this hour. Please wait a little.");
  try {
    await sync(user.id, id as ProviderId);
    revalidatePath("/app", "layout");
    return ok(p.oauth?.push ? `The ${p.name} connection works. New runs arrive after your watch syncs.` : `${p.name} is up to date.`);
  } catch { return fail(`We could not sync ${p.name}. If this keeps happening, disconnect and connect it again.`); }
}
export async function disconnectProvider(id: string): Promise<ActionResult> {
  const { user } = await requireRunner(), p = providerById(id);
  if (!p) return fail("Unknown service.");
  await disconnect(user.id, p.id);
  revalidatePath("/app", "layout");
  return ok(`${p.name} is disconnected.`);
}
const runsSchema = z.array(z.object({ startedAt: z.iso.datetime(), km: z.number().nullable(), seconds: z.number().int(), hr: z.number().nullable() })).min(1).max(IMPORT_BATCH);
/** Saves run summaries read from files in the browser. Each one is checked again here. */
export async function importRuns(input: unknown): Promise<ActionResult<{ added: number; known: number }>> {
  const { user, db, profile } = await requireRunner(), p = runsSchema.safeParse(input);
  if (!p.success) return fail("We could not read these runs. Please choose the files again.");
  if (!(await allowed(`import:${user.id}`, 60, 3600))) return fail("You have imported many files this hour. Please wait a little.");
  try {
    const runs = p.data.flatMap((r) => { try { return [checked(r)]; } catch { return []; } });
    const rows = new Map(runs.map((a) => [createHash("sha256").update(a.startedAt).digest("hex").slice(0, 32), a]));
    const consent = await must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "health_data").maybeSingle());
    const known = new Set((await must(db.from("running_history").select("external_id").eq("user_id", user.id).eq("source", "file_import").in("external_id", [...rows.keys()]))).map((r) => r.external_id));
    const fresh = [...rows].filter(([id]) => !known.has(id));
    await storeImported(user.id, "file_import", { activities: fresh.map(([external_id, a]) => ({ external_id, date: todayIn(profile.timezone, new Date(a.startedAt)), startedAt: a.startedAt, km: a.km, seconds: a.seconds, hr: consent?.granted ? a.hr : null, device: null })), metrics: [] });
    revalidatePath("/app", "layout");
    return ok(undefined, { added: fresh.length, known: known.size });
  } catch (e) {
    await logError("import", e);
    return fail("We could not save these runs. Please try again.");
  }
}
