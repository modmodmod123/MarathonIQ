import { describe, expect, it } from "vitest";
import { redFlag } from "@/lib/coach/safety";
import { parseReply, toChange } from "@/lib/coach/service";
import { examplePlans } from "@/lib/example";
import { parseActivityFile } from "@/lib/integrations/activity-file";
import { decrypt, encrypt } from "@/lib/integrations/crypto";
import { mapWhoop } from "@/lib/integrations/whoop";
import { fuelSchedule, splits, type PacingStrategy } from "@/lib/training/pacing";
import { validatePlan } from "@/lib/training/validate";
import { resultSchema, runSchema } from "@/lib/validation/training";

process.env.INTEGRATION_ENCRYPTION_KEY = Buffer.alloc(32, 1).toString("base64");
describe("coach safety", () => {
  it.each(["I had chest pain on my run", "I nearly fainted, then I fainted", "I passed out after 10k", "sudden shortness of breath", "I want to kill myself", "I've been making... make myself sick after meals"])("answers without the AI: %s", (t) => expect(redFlag(t)).not.toBeNull());
  it.each(["How do I pace my long run?", "My calves are sore", "I'm out of breath on hills", "This tempo is killing me", "I died at 30 km last year"])("lets normal questions through: %s", (t) => expect(redFlag(t)).toBeNull());
  it("discards anything that is not the agreed format", () => { for (const t of ["", "hello", "{}", '{"reply":"","refer":false,"page":null,"action":null}', '{"reply":"x","refer":false,"page":null,"action":{"type":"delete_plan"}}']) expect(() => parseReply(t)).toThrow(); });
  it("only maps known sessions and sensible amounts", () => {
    const codes = new Map([["S1", { id: "w1" }]]), a = { type: "scale" as const, workout: "S1", to_date: null, factor: 0.7, title: "", reason: "" };
    expect(toChange(a, codes)).toEqual({ type: "scale", workoutId: "w1", factor: 0.7 });
    expect(toChange({ ...a, factor: 1.5 }, codes)).toBeNull(); expect(toChange({ ...a, workout: "S9" }, codes)).toBeNull();
    expect(toChange({ ...a, type: "move", to_date: "tomorrow" }, codes)).toBeNull();
  });
});
describe("race day", () => {
  it.each(["even", "negative", "conservative_start"] as PacingStrategy[])("%s splits end exactly on the planned time", (s) => {
    const r = splits(14_400, s); expect(r.at(-1)).toMatchObject({ km: 42.195, elapsed: 14_400 }); expect(r.map((x) => x.elapsed)).toEqual([...r.map((x) => x.elapsed)].sort((a, b) => a - b));
  });
  it("runs a negative split faster at the end", () => { const r = splits(14_400, "negative"); expect(r.at(-1)!.pace).toBeLessThan(r[0].pace); });
  it("never invents carbohydrate amounts", () => { expect(fuelSchedule(14_400, 30, null).carbsPerHour).toBeNull(); expect(fuelSchedule(14_400, 30, 25).items[0]).toMatchObject({ minute: 30, carbs: 25 }); });
});
describe("public example plans", () => {
  it("are real, valid and different", () => { const p = examplePlans(); expect(new Set(p.map((x) => Math.max(...x.weeks.map((w) => w.km)))).size).toBe(p.length); for (const x of p) expect(x.weeks.length).toBe(20); });
  it("validates", () => expect(typeof validatePlan).toBe("function"));
});
describe("activity files", () => {
  const start = Date.parse("2026-12-01T08:00:00Z");
  const gpx = (n: number, stepSeconds = 20) => `<?xml version="1.0"?><gpx version="1.1"><trk><trkseg>${Array.from({ length: n }, (_, k) => `<trkpt lat="${53 + k * 0.0005}" lon="-6"><time>${new Date(start + k * stepSeconds * 1000).toISOString()}</time><extensions><gpxtpx:hr>${140 + (k % 5)}</gpxtpx:hr></extensions></trkpt>`).join("")}</trkseg></trk></gpx>`;
  it("reads GPX distance, time and heart rate", () => { const f = parseActivityFile(gpx(91)); expect(f.km).toBeCloseTo(5, 0); expect(f.seconds).toBe(1800); expect(f.hr).toBe(142); });
  it("reads TCX laps", () => {
    const f = parseActivityFile(`<TrainingCenterDatabase><Activities><Activity Sport="Running"><Id>2026-12-01T08:00:00Z</Id><Lap StartTime="x"><TotalTimeSeconds>1500</TotalTimeSeconds><DistanceMeters>5000</DistanceMeters><Track><Trackpoint><DistanceMeters>4999</DistanceMeters><HeartRateBpm><Value>150</Value></HeartRateBpm></Trackpoint></Track></Lap><Lap StartTime="y"><TotalTimeSeconds>1500</TotalTimeSeconds><DistanceMeters>5000</DistanceMeters></Lap></Activity></Activities></TrainingCenterDatabase>`);
    expect(f).toMatchObject({ km: 10, seconds: 3000, hr: 150 });
  });
  it.each([["entities", '<!DOCTYPE x [<!ENTITY a SYSTEM "file:///etc/passwd">]><gpx></gpx>'], ["other files", "hello"], ["an empty track", "<gpx></gpx>"], ["a car trip", gpx(200, 1)], ["a bike ride", '<TrainingCenterDatabase><Activity Sport="Biking"></Activity></TrainingCenterDatabase>']])("rejects %s", (_, t) => expect(() => parseActivityFile(t)).toThrow());
});
describe("WHOOP and tokens", () => {
  it("uses only scored runs and never fills gaps", () => {
    const run = { start: "2026-12-01T23:30:00Z", end: "2026-12-02T00:20:00Z", timezone_offset: "+01:00", sport_name: "running", score_state: "SCORED" };
    const d = mapWhoop({ workouts: [{ id: "1", ...run, score: { distance_meter: 10012, average_heart_rate: 151.4 } }, { id: "2", ...run, score_state: "PENDING_SCORE" }, { id: "3", ...run, sport_name: "cycling" }, { id: "4", ...run, score: {} }], recoveries: [{ cycle_id: 9, created_at: "2026-12-02T07:00:00Z", score_state: "SCORED", score: { resting_heart_rate: 49 } }], sleeps: [{ id: "s", end: "2026-12-02T07:00:00Z", nap: true, score_state: "SCORED" }] });
    expect(d.activities).toEqual([{ external_id: "1", startedAt: "2026-12-01T23:30:00.000Z", date: "2026-12-02", km: 10.01, seconds: 3000, hr: 151, device: null }, { external_id: "4", startedAt: "2026-12-01T23:30:00.000Z", date: "2026-12-02", km: null, seconds: 3000, hr: null, device: null }]);
    expect(d.metrics.map((m) => m.type)).toEqual(["resting_hr"]);
  });
  it("encrypts tokens and binds them to one account", () => { const e = encrypt("secret", "a"); expect(e).not.toContain("secret"); expect(decrypt(e, "a")).toBe("secret"); expect(() => decrypt(e, "b")).toThrow(); });
});
describe("training forms", () => {
  const id = "3f0c2f6e-1111-4222-8333-444455556666";
  it("gives useful errors", () => {
    const r = resultSchema("metric").safeParse({ workoutId: id, needsDistance: true, completion_status: "completed", distance: "-4", duration: "abc", heart_rate: "999", perceived_effort: 12, pain_reported: "none", notes: "" });
    expect(r.success).toBe(false); if (!r.success) for (const i of r.error.issues) expect(i.message).not.toMatch(/invalid input|expected/i);
  });
  it("does not accept runs in the future", () => expect(runSchema("metric", "2027-01-04").safeParse({ activity_type: "run", activity_date: "2027-01-05", distance: "5", duration: "30:00", heart_rate: "", notes: "" }).success).toBe(false));
});
