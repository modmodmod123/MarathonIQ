import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getUserId } from "@/lib/auth";
import { flag } from "@/lib/flags";
import { env } from "@/lib/env";
import { providerById } from "@/lib/integrations/providers";
import { isConfigured, redirectUri } from "@/lib/integrations/service";
import { safeNext } from "@/lib/validation/auth";

export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const user = await getUserId(), p = providerById((await params).provider);
  if (!user) return NextResponse.redirect(new URL("/login", env.siteUrl));
  const back = safeNext(request.nextUrl.searchParams.get("return"), "/app/settings");
  if (!p?.oauth || !isConfigured(p) || (p.id === "whoop" && !(await flag("whoop")))) return NextResponse.redirect(new URL(back, env.siteUrl));
  const state = randomBytes(16).toString("hex");
  (await cookies()).set(`oauth_${p.id}`, JSON.stringify({ state, back, user: user.id }), { httpOnly: true, secure: env.siteUrl.startsWith("https"), sameSite: "lax", maxAge: 600, path: "/api/integrations" });
  const url = new URL(p.oauth.authorize);
  url.search = new URLSearchParams({ response_type: "code", client_id: process.env[p.oauth.clientIdEnv]!, redirect_uri: redirectUri(p.id), scope: p.oauth.scopes.join(" "), state }).toString();
  return NextResponse.redirect(url);
}
