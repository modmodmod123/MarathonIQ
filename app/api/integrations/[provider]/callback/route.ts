import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { getUserId } from "@/lib/auth";
import { env } from "@/lib/env";
import { providerById } from "@/lib/integrations/providers";
import { completeConnection, isConfigured } from "@/lib/integrations/service";
import { track } from "@/lib/telemetry";
import { safeNext } from "@/lib/validation/auth";

export async function GET(request: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const user = await getUserId(), p = providerById((await params).provider), jar = await cookies(), q = request.nextUrl.searchParams;
  let saved: { state?: string; back?: string; user?: string; verifier?: string } = {};
  try { saved = JSON.parse(jar.get(`oauth_${p?.id}`)?.value ?? "{}"); } catch { /* treated as missing */ }
  const go = (outcome: string) => {
    const url = new URL(safeNext(saved.back, "/app/settings"), env.siteUrl);
    url.searchParams.set("integration", outcome);
    const res = NextResponse.redirect(url);
    if (p) res.cookies.set(`oauth_${p.id}`, "", { path: "/api/integrations", maxAge: 0 });
    return res;
  };
  if (!user || !p?.oauth || !isConfigured(p) || !saved.state || saved.state !== q.get("state") || saved.user !== user.id) return go("failed");
  const code = q.get("code");
  if (!code) return go("cancelled");
  try {
    await completeConnection(user.id, p.id, code, saved.verifier);
    await track(user.id, "integration_connected", { provider: p.id });
    return go("connected");
  } catch { return go("failed"); }
}
