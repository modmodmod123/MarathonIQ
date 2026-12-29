import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getUserId } from "@/lib/auth";
import { env } from "@/lib/env";
import { providerById } from "@/lib/integrations/providers";
import { isOffered, redirectUri } from "@/lib/integrations/service";
import { safeNext } from "@/lib/validation/auth";

export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const user = await getUserId(), p = providerById((await params).provider);
  if (!user) return NextResponse.redirect(new URL("/login", env.siteUrl));
  if (user.guest) return NextResponse.redirect(new URL("/app/save-plan?why=account", env.siteUrl)); // Their history should not depend on one browser.
  const back = safeNext(request.nextUrl.searchParams.get("return"), "/app/settings");
  if (!p?.oauth || !(await isOffered(p))) return NextResponse.redirect(new URL(back, env.siteUrl));
  const state = randomBytes(16).toString("hex"), verifier = p.oauth.pkce ? randomBytes(48).toString("base64url") : undefined;
  (await cookies()).set(`oauth_${p.id}`, JSON.stringify({ state, back, user: user.id, verifier }), { httpOnly: true, secure: env.siteUrl.startsWith("https"), sameSite: "lax", maxAge: 600, path: "/api/integrations" });
  const url = new URL(p.oauth.authorize);
  url.search = new URLSearchParams({ response_type: "code", client_id: process.env[p.oauth.clientIdEnv]!, redirect_uri: redirectUri(p.id), state, ...(p.oauth.scopes.length ? { scope: p.oauth.scopes.join(" ") } : {}), ...(verifier ? { code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" } : {}) }).toString();
  return NextResponse.redirect(url);
}
