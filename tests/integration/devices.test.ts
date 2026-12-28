import type { Server } from "node:http";
import { NextRequest } from "next/server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/webhooks/garmin/[token]/route";
import type { ProviderId } from "@/lib/integrations/providers";
import { completeConnection, disconnect, disconnectAll, garminWebhookToken, listProviders, sync } from "@/lib/integrations/service";
import { must } from "@/lib/services/profile";
import { loadActivities, type Ctx } from "@/lib/services/training";
import { admin } from "@/lib/supabase/admin";
import { device, startStubs } from "../e2e/stubs.mjs";
import { cleanUp, onboarded, TODAY } from "./helpers";

let stub: Server, c: Ctx;
beforeAll(async () => { stub = startStubs(4012); c = await onboarded("premium"); });
afterAll(async () => { stub.close(); await cleanUp(); });
beforeEach(() => { Object.assign(device, { calls: [], permissions: ["ACTIVITY_EXPORT"], alive: true, tokenStatus: 200, garminId: `g-${c.user.id}` }); });

const VERIFIER = "v".repeat(64);
const row = async (p: ProviderId) => must(admin().from("integrations").select("*").eq("user_id", c.user.id).eq("provider", p).maybeSingle());
const tokens = async (id: string) => must(admin().from("integration_credentials").select("*").eq("integration_id", id));
const push = (body: unknown, token = garminWebhookToken()!, headers = {}) => POST(new NextRequest("http://localhost/x", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers }), { params: Promise.resolve({ token }) });
const noon = Date.parse(`${TODAY}T12:00:00Z`) / 1000 - 86400;
const run = (x = {}) => ({ userId: `g-${c.user.id}`, activityId: 501, activityType: "RUNNING", startTimeInSeconds: noon, startTimeOffsetInSeconds: 0, durationInSeconds: 3000, distanceInMeters: 10000, averageHeartRateInBeatsPerMinute: 150, deviceName: "Forerunner 265", ...x });
const history = async () => must(c.db.from("running_history").select("*").eq("source", "garmin"));

describe("Garmin", () => {
  it("does not count as connected when the runner shares no activities", async () => {
    device.permissions = ["HEALTH_EXPORT"];
    await expect(completeConnection(c.user.id, "garmin", "code", VERIFIER)).rejects.toThrow();
    expect(await row("garmin")).toMatchObject({ connection_status: "expired", last_error: "no_activity_permission" });
    expect((await listProviders(c.user.id)).find((p) => p.id === "garmin")?.reason).toMatch(/allow activities/);
  });
  it("connects with a one-time code and stores only encrypted tokens", async () => {
    await completeConnection(c.user.id, "garmin", "code", VERIFIER);
    const r = await row("garmin"); expect(r).toMatchObject({ connection_status: "connected", last_sync_at: null, last_error: null, external_account_id: device.garminId });
    expect(device.calls[0].body).toContain(`code_verifier=${VERIFIER}`);
    expect(JSON.stringify(await tokens(r!.id))).not.toMatch(/garmin-(access|refresh)/);
  });
  it("turns away messages without the secret address, for another app, or that make no sense", async () => {
    expect((await push({ activities: [run()] }, "0".repeat(40))).status).toBe(401);
    expect((await push({ activities: [run()] }, undefined, { "garmin-client-id": "someone-else" })).status).toBe(401);
    expect((await push("not json")).status).toBe(400); expect((await push("null")).status).toBe(400);
    expect((await push({ activities: [run({ userId: "stranger" })] })).status).toBe(200);
    expect(await history()).toEqual([]);
  });
  it("stores a run once, takes corrections, and counts it next to a logged run once", async () => {
    const body = { activities: [run()], dailies: [{ userId: `g-${c.user.id}`, calendarDate: TODAY, restingHeartRateInBeatsPerMinute: 47 }] };
    expect((await push(body)).status).toBe(200); expect((await push(body)).status).toBe(200); await push({ activities: [run({ distanceInMeters: 10200 })] });
    const h = await history(); expect(h).toHaveLength(1); expect(h[0]).toMatchObject({ distance: 10.2, average_heart_rate: 150, device: "Forerunner 265" });
    expect((await must(c.db.from("runner_metrics").select("numeric_value").eq("source", "garmin"))).map((m) => m.numeric_value)).toEqual([47]);
    expect((await row("garmin"))!.last_sync_at).not.toBeNull();
    await must(c.db.from("running_history").insert({ user_id: c.user.id, activity_date: h[0].activity_date, distance: 10, duration_seconds: 3010 }));
    expect((await loadActivities(c, h[0].activity_date)).filter((a) => a.date === h[0].activity_date)).toHaveLength(1);
  });
  it("keeps heart rate and sleep out without health consent", async () => {
    await must(admin().from("user_consents").update({ granted: false }).eq("user_id", c.user.id).eq("consent_type", "health_data"));
    await push({ activities: [run({ activityId: 502, startTimeInSeconds: noon - 3 * 86400 })], hrv: [{ userId: `g-${c.user.id}`, calendarDate: TODAY, lastNightAvg: 60 }] });
    await must(admin().from("user_consents").update({ granted: true }).eq("user_id", c.user.id).eq("consent_type", "health_data"));
    expect((await history()).find((r) => r.external_id === "502")).toMatchObject({ average_heart_rate: null });
    expect(await must(c.db.from("runner_metrics").select("id").eq("metric_type", "hrv").eq("source", "garmin"))).toEqual([]);
  });
  it("follows changes the runner makes at Garmin", async () => {
    const about = { userId: `g-${c.user.id}` };
    await push({ userPermissionsChange: [{ ...about, permissions: [] }] }); expect((await row("garmin"))!.connection_status).toBe("expired");
    await push({ userPermissionsChange: [{ ...about, permissions: ["ACTIVITY_EXPORT"] }] }); expect((await row("garmin"))!.connection_status).toBe("connected");
    await push({ deregistrations: [about] }); expect((await row("garmin"))!.connection_status).toBe("connected"); // A late message about an older connection.
    device.alive = false; await push({ deregistrations: [about] });
    const r = await row("garmin"); expect(r).toMatchObject({ connection_status: "disconnected", external_account_id: null }); expect(await tokens(r!.id)).toEqual([]);
  });
});
describe("Polar and WHOOP", () => {
  it("connects Polar, imports runs and overnight HRV, and ends access at Polar on disconnect", async () => {
    device.exercises = [{ id: "p1", start_time: `${TODAY}T07:00:00`, start_time_utc_offset: 0, duration: "PT45M", distance: 9000, sport: "RUNNING", device: "Polar Vantage V3" }];
    await completeConnection(c.user.id, "polar", "code");
    expect(device.calls[0].auth).toBe(`Basic ${Buffer.from("polar-id:stand-in").toString("base64")}`);
    expect(await row("polar")).toMatchObject({ connection_status: "connected", external_account_id: "4711" });
    expect(await must(c.db.from("running_history").select("distance, device").eq("source", "polar"))).toEqual([{ distance: 9, device: "Polar Vantage V3" }]);
    await disconnect(c.user.id, "polar");
    expect(device.calls.at(-1)).toMatchObject({ kind: "polar", method: "DELETE", at: "/users/4711" }); expect((await row("polar"))!.connection_status).toBe("disconnected");
  });
  it("survives two refreshes at the same moment, and asks to reconnect when access has ended", async () => {
    await completeConnection(c.user.id, "whoop", "code"); const id = (await row("whoop"))!.id;
    const expire = () => must(admin().from("integration_credentials").update({ expires_at: new Date(0).toISOString() }).eq("integration_id", id));
    await expire(); device.tokenStatus = 400; // Our refresh is refused because another request has just used it...
    setTimeout(() => void admin().from("integration_credentials").update({ expires_at: new Date(Date.now() + 9e6).toISOString(), updated_at: new Date().toISOString() }).eq("integration_id", id).then(() => {}), 500); // ...and stored the result.
    await sync(c.user.id, "whoop"); expect((await row("whoop"))!.connection_status).toBe("connected");
    await expire(); await expect(sync(c.user.id, "whoop")).rejects.toThrow(); expect((await row("whoop"))!.connection_status).toBe("expired");
  });
  it("ends every connection when an account is deleted, even if a service does not answer", async () => {
    device.alive = false; await disconnectAll(c.user.id);
    expect(await must(admin().from("integrations").select("id").eq("user_id", c.user.id).neq("connection_status", "disconnected"))).toEqual([]);
  });
  it("offers a connection only while its switch is on", async () => {
    const state = async () => (await listProviders(c.user.id)).find((p) => p.id === "garmin")!.state; expect(await state()).toBe("available");
    await must(admin().from("feature_flags").update({ enabled: false }).eq("key", "garmin")); const off = await state(); await must(admin().from("feature_flags").update({ enabled: true }).eq("key", "garmin"));
    expect(off).toBe("not_configured");
  });
});
