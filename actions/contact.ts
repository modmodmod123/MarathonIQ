"use server";
import { headers } from "next/headers";
import { fail, GENERIC, invalid, ok, type ActionResult } from "@/lib/action";
import { getUserId } from "@/lib/auth";
import { admin } from "@/lib/supabase/admin";
import { allowed, logError } from "@/lib/telemetry";
import { contactSchema } from "@/lib/validation/contact";

export async function sendMessage(input: unknown): Promise<ActionResult> {
  const p = contactSchema.safeParse(input);
  if (!p.success) return invalid(p.error);
  const { website, ...row } = p.data, sent = ok("Thank you. Your message has reached us, and we will reply by email.");
  if (website) return sent; // A hidden field that only bots fill in.
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  if (!(await allowed(`contact:${ip}`, 5, 3600))) return fail("You have sent several messages already. Please try again in an hour.");
  const { error } = await admin().from("support_requests").insert({ ...row, user_id: (await getUserId())?.id ?? null });
  if (error) { await logError("contact", error); return fail(GENERIC); }
  return sent;
}
