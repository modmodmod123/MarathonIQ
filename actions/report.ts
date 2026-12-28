"use server";
import { getUserId } from "@/lib/auth";
import { allowed, logError } from "@/lib/telemetry";
export async function reportError(digest?: string) {
  const user = await getUserId();
  if (user && (await allowed(`report:${user.id}`, 20, 3600))) await logError("page", { code: "render_error", digest: String(digest ?? "").slice(0, 40) });
}
