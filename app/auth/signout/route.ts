import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

async function signOut() {
  await (await createClient()).auth.signOut({ scope: "local" });
  return NextResponse.redirect(new URL("/", env.siteUrl), { status: 303 });
}
export const POST = signOut;
/** Only reached by redirect when an account no longer exists. Browsers must not prefetch this. */
export async function GET(request: Request) {
  const { data } = await (await createClient()).auth.getUser();
  if (data.user && request.headers.get("sec-fetch-site") === "cross-site") return NextResponse.redirect(new URL("/app/dashboard", env.siteUrl));
  return signOut();
}
