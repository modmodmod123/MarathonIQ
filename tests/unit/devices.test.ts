import { crc32, deflateRawSync, gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { parseFit } from "@/lib/integrations/fit";
import { mapGarmin } from "@/lib/integrations/garmin";
import { isoSeconds, mapPolar } from "@/lib/integrations/polar";
import { readFiles } from "@/lib/integrations/read-files";
import { mergeActivities, syncedRunFor, type Activity } from "@/lib/training/stats";

// Written with Garmin's own FIT SDK, so the reader is checked against the real format.
const RUN = Buffer.from("DgLnUp8AAAAuRklUJT5AAAAAAAUAAQIBAoQCAoQEBIYDBIwABAEAoRCAMnFF0gQAAEEAABQAA/0EhgMBAgUEhgGAMnFFjAAAAAABgTJxRY0sAQAAAYIycUWOWAIAAAGDMnFFj4QDAAABhDJxRZCwBAAAQgAAEgAJ/QSGAgSG/gKEBQECBgECBwSGCASGCQSGEAECAoAycUWAMnFFAAABAHSdLwC6xy0AGEcPAJen0w==", "base64");
const RIDE = Buffer.from("DgLnUpcAAAAuRklUJJhAAAAAAAUAAQIBAoQCAoQEBIYDBIwABAEAoRCAMnFF0gQAAEEAABQAA/0EhgMBAgUEhgGAMnFFjAAAAAABgTJxRY0sAQAAAYIycUWOWAIAAAGDMnFFj4QDAAABhDJxRZCwBAAAQgAAEgAH/QSGAgSG/gKEBQECBwSGCASGCQSGAoAycUWAMnFFAAACgO42AIDuNgDAxi0AKXI=", "base64");
function zip(files: [string, Buffer][], store = false) {
  const parts: Buffer[] = [], index: Buffer[] = [];
  let at = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name), body = store ? data : deflateRawSync(data), h = Buffer.alloc(30), c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(store ? 0 : 8, 8); h.writeUInt32LE(crc32(data), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(store ? 0 : 8, 10); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, body); index.push(c, n); at += 30 + n.length + body.length;
  }
  const dir = Buffer.concat(index), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, dir, end]);
}
const file = (name: string, data: Buffer) => new File([new Uint8Array(data)], name);
const run = { startedAt: "2026-12-01T08:00:00.000Z", km: 10.01, seconds: 3000, hr: 151 };

describe("files from watches", () => {
  it("reads a Garmin FIT run, using moving time", () => expect(parseFit(RUN)).toEqual([run]));
  it("leaves out rides, damaged files and other content", () => { expect(() => parseFit(RIDE)).toThrow(/not a run/); expect(() => parseFit(RUN.subarray(0, 60))).toThrow(); expect(() => parseFit(Buffer.from("hello, this is not one"))).toThrow(); });
  it("reads one run, whether plain, gzipped or in Garmin's ZIP", async () => { for (const f of [file("a.fit", RUN), file("a.fit.gz", gzipSync(RUN)), file("1234.zip", zip([["1234_ACTIVITY.fit", RUN]])), file("s.zip", zip([["x.fit", RUN]], true))]) expect(await readFiles([f])).toEqual({ runs: [run], problems: [], otherFiles: 0 }); });
  it("reads a whole account export with ZIP files inside, and counts a repeated run once", async () => {
    const inner = zip([["a_1.fit", RUN], ["a_2.fit", RIDE], ["a_3.fit", RUN]]), out = await readFiles([file("export.zip", zip([["DI_CONNECT/x/summary.json", Buffer.from("{}")], ["DI_CONNECT/DI-Connect-Uploaded-Files/UploadedFiles_1.zip", inner]]))]);
    expect(out).toEqual({ runs: [run], problems: [], otherFiles: 1 });
  });
  it("names the file when something is wrong", async () => { const r = await readFiles([file("ride.fit", RIDE), file("bad.zip", Buffer.from("nope")), file("notes.txt", Buffer.from("hi"))]); expect(r.runs).toEqual([]); expect(r.problems.map((p) => p.split(":")[0])).toEqual(["ride.fit", "bad.zip", "notes.txt"]); });
});
describe("Garmin and Polar data", () => {
  it("maps one runner's Garmin runs and health data, and nothing else", () => {
    const a = { userId: "g1", activityId: 9, activityType: "TRAIL_RUNNING", startTimeInSeconds: 1796080000, startTimeOffsetInSeconds: 3600, durationInSeconds: 3000, distanceInMeters: 10012.4, averageHeartRateInBeatsPerMinute: 151, deviceName: "Forerunner 265" };
    const d = mapGarmin({ activities: [a, { ...a, activityId: 10, userId: "g2" }, { ...a, activityId: 11, activityType: "BIKE_TO_RUN_TRANSITION" }, { ...a, activityId: 12, activityType: "ROAD_BIKING" }], dailies: [{ userId: "g1", calendarDate: "2026-12-01", restingHeartRateInBeatsPerMinute: 48 }, { userId: "g1", calendarDate: "2026-12-02" }], sleeps: [{ userId: "g1", calendarDate: "2026-12-01", deepSleepDurationInSeconds: 5400, lightSleepDurationInSeconds: 14400, remSleepInSeconds: 7200 }], hrv: [{ userId: "g1", calendarDate: "2026-12-01", lastNightAvg: 62 }] }, "g1");
    expect(d.activities).toHaveLength(1); expect(d.activities[0]).toMatchObject({ external_id: "9", km: 10.01, seconds: 3000, hr: 151, device: "Forerunner 265" });
    expect(d.metrics.map((m) => [m.type, m.value])).toEqual([["resting_hr", 48], ["hrv", 62], ["sleep_duration", 7.5]]);
  });
  it("maps Polar runs in the runner's local date", () => {
    expect(isoSeconds("PT1H2M3.5S")).toBe(3724); expect(isoSeconds("nope")).toBe(0);
    const e = { id: "p", start_time: "2026-12-02T00:20:00", start_time_utc_offset: 60, duration: "PT50M", distance: 10000, heart_rate: { average: 150 }, sport: "OTHER", detailed_sport_info: "TRAIL_RUNNING", device: "Polar Vantage V3" };
    const d = mapPolar({ exercises: [e, { ...e, id: "w", detailed_sport_info: "WATER_RUNNING" }, { ...e, id: "c", detailed_sport_info: "CYCLING" }], nights: [{ date: "2026-12-02", light_sleep: 18000, deep_sleep: 5400, rem_sleep: 3600 }], recharges: [{ date: "2026-12-02" }] });
    expect(d.activities).toEqual([{ external_id: "p", date: "2026-12-02", startedAt: "2026-12-01T23:20:00.000Z", km: 10, seconds: 3000, hr: 150, device: "Polar Vantage V3" }]);
    expect(d.metrics).toEqual([{ external_id: "2026-12-02", type: "sleep_duration", value: 7.5, unit: "h", date: "2026-12-02" }]);
  });
});
describe("a run that arrives twice", () => {
  const a = (x: Partial<Activity>): Activity => ({ id: Math.random().toString(), date: "2026-12-01", km: 10, seconds: 3000, hr: null, rpe: null, type: "run", title: "Run", source: "garmin", ...x });
  const logged = a({ source: "manual", workoutId: "w", type: "easy", km: 10, rpe: 4 });
  it("counts a logged session and its synced run once, and keeps the runner's numbers", () => { const m = mergeActivities([logged, a({ km: 10.3, hr: 150, device: "Garmin fenix 8" })]); expect(m).toHaveLength(1); expect(m[0]).toMatchObject({ workoutId: "w", km: 10, rpe: 4, hr: 150, also: [{ source: "garmin", device: "Garmin fenix 8" }] }); });
  it("counts the same run from two devices and a file once", () => expect(mergeActivities([a({ startedAt: "2026-12-01T08:00:00Z" }), a({ source: "whoop", startedAt: "2026-12-01T08:01:00Z", km: null }), a({ source: "file_import", startedAt: "2026-12-01T08:00:00Z" })])).toHaveLength(1));
  it("keeps two runs on one day", () => {
    expect(mergeActivities([a({ km: 8 }), a({ km: 8 })])).toHaveLength(2);
    const m = mergeActivities([logged, a({ km: 9 }), a({ km: 10.1 })]); expect(m).toHaveLength(2); expect(m.reduce((n, x) => n + x.km!, 0)).toBe(19);
    expect(mergeActivities([a({ source: "manual" }), logged])).toHaveLength(2); expect(mergeActivities([logged, a({ km: 3, seconds: 900 })])).toHaveLength(2);
    expect(mergeActivities([a({ startedAt: "2026-12-01T08:00:00Z" }), a({ source: "whoop", startedAt: "2026-12-01T18:00:00Z" })])).toHaveLength(2);
  });
  it("offers the best matching device run for the log form", () => { const runs = [a({ km: 4 }), a({ km: 9.8 }), logged]; expect(syncedRunFor(runs, "2026-12-01", 10)?.km).toBe(9.8); expect(syncedRunFor([logged], "2026-12-01", 10)).toBeNull(); });
});
