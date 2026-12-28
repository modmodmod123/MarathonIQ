import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/validation/auth";

const TYPES: EmailOtpType[] = ["email", "recovery", "email_change"];
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const token_hash = q.get("token_hash"), type = q.get("type") as EmailOtpType;
  if (token_hash && TYPES.includes(type)) {
    const { error } = await (await createClient()).auth.verifyOtp({ token_hash, type });
    if (!error) return NextResponse.redirect(new URL(type === "recovery" ? "/reset-password" : safeNext(q.get("next")), env.siteUrl));
  }
  return NextResponse.redirect(new URL(type === "recovery" ? "/forgot-password?expired=1" : "/login?expired=1", env.siteUrl));
}
