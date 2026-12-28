import type { ZodError } from "zod";

export type ActionResult<T = undefined> = { ok: true; message?: string; data?: T } | { ok: false; message: string; fields?: Record<string, string> };
export const ok = <T = undefined>(message?: string, data?: T): ActionResult<T> => ({ ok: true, message, data });
export const fail = (message: string, fields?: Record<string, string>) => ({ ok: false as const, message, fields });
export function invalid(error: ZodError) {
  const fields: Record<string, string> = {};
  for (const i of error.issues) fields[i.path.join(".")] ??= i.message;
  return fail("Please check the highlighted fields.", fields);
}
export const GENERIC = "Something went wrong on our side. Nothing was changed. Please try again.";
