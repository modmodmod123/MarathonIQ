import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { GarminPush } from "@/lib/integrations/garmin";
import { providerById } from "@/lib/integrations/providers";
import { garminWebhookToken, isConfigured, receiveGarmin } from "@/lib/integrations/service";
import { logError } from "@/lib/telemetry";

export const maxDuration = 60;
const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

/** Receives summaries from Garmin. Anything other than 200 makes Garmin send the message again later. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const expected = garminWebhookToken(), client = request.headers.get("garmin-client-id");
  if (!expected || !isConfigured(providerById("garmin")!) || !same((await params).token, expected) || (client && client !== process.env.GARMIN_CLIENT_ID)) return new NextResponse(null, { status: 401 });
  let body: unknown;
  try { body = await request.json(); } catch { return new NextResponse(null, { status: 400 }); }
  if (!body || typeof body !== "object") return new NextResponse(null, { status: 400 });
  try { await receiveGarmin(body as GarminPush); } catch (e) { await logError("garmin_webhook", e); return new NextResponse(null, { status: 500 }); }
  return new NextResponse(null, { status: 200 });
}
