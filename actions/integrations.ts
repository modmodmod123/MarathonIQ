"use server";
import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { fail, ok, type ActionResult } from "@/lib/action";
import { requireRunner } from "@/lib/auth";
import { ActivityFileError, parseActivityFile } from "@/lib/integrations/activity-file";
import { providerById, type ProviderId } from "@/lib/integrations/providers";
import { disconnect, storeImported, sync } from "@/lib/integrations/service";
import { must } from "@/lib/services/profile";
import { todayIn } from "@/lib/training/dates";
import { allowed, logError } from "@/lib/telemetry";
import { formatDistance } from "@/lib/units";

export async function syncProvider(id: string): Promise<ActionResult> {
  const { user } = await requireRunner(), p = providerById(id);
  if (p?.mode !== "oauth") return fail("This service cannot be synced.");
  if (!(await allowed(`sync:${user.id}`, 6, 3600))) return fail("You have synced several times this hour. Please wait a little.");
  try {
    await sync(user.id, id as ProviderId);
    revalidatePath("/app", "layout");
    return ok(`${p.name} is up to date.`);
  } catch { return fail(`We could not sync ${p.name}. If this keeps happening, disconnect and connect it again.`); }
}
export async function disconnectProvider(id: string): Promise<ActionResult> {
  const { user } = await requireRunner(), p = providerById(id);
  if (!p) return fail("Unknown service.");
  await disconnect(user.id, p.id);
  revalidatePath("/app", "layout");
  return ok(`${p.name} is disconnected.`);
}
export async function importActivity(form: FormData): Promise<ActionResult> {
  const { user, db, profile, units } = await requireRunner(), file = form.get("file");
  if (!(file instanceof File) || !file.size) return fail("Choose a GPX or TCX file.");
  if (file.size > 900_000) return fail("This file is too large. The limit is 900 KB. A TCX export is often smaller than GPX.");
  if (!(await allowed(`import:${user.id}`, 60, 3600))) return fail("You have imported many files this hour. Please wait a little.");
  try {
    const a = parseActivityFile(await file.text());
    const external_id = createHash("sha256").update(a.startedAt).digest("hex").slice(0, 32);
    if ((await must(db.from("running_history").select("id").eq("user_id", user.id).eq("external_id", external_id).eq("source", "file_import"))).length) return fail("You have already imported this run.");
    const consent = await must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "health_data").maybeSingle());
    await storeImported(user.id, "file_import", { activities: [{ external_id, date: todayIn(profile.timezone, new Date(a.startedAt)), km: a.km, seconds: a.seconds, hr: consent?.granted ? a.hr : null }], metrics: [] });
    revalidatePath("/app", "layout");
    return ok(`Imported a ${formatDistance(a.km, units)} run.`);
  } catch (e) {
    if (e instanceof ActivityFileError) return fail(e.message);
    await logError("import", e);
    return fail("We could not read this file.");
  }
}
