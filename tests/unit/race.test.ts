import { describe, expect, it } from "vitest";
import { KNOWN_RACES } from "@/lib/race/catalogue";
import { climateAt, placeById, searchPlaces } from "@/lib/race/places";
import { raceConditions, utcOffset } from "@/lib/services/race";
import { courseCost, courseFactor, CourseError, parseCourse, slopeFactor, terrainOf } from "@/lib/training/course";
import { generatePlan } from "@/lib/training/generate";
import { splits } from "@/lib/training/pacing";
import { conditionCosts, homeClock, raceCountdown, raceFacts } from "@/lib/training/race";
import { QUALITY_TYPES, type RaceConditions } from "@/lib/training/types";
import { localiseText } from "@/lib/units";
import { runner } from "./fixtures";

const goal = (over: Partial<Parameters<typeof raceConditions>[0]> = {}) => ({ race_date: "2027-05-23", race_place_id: null, race_key: null, race_start_time: null, course_terrain: null, course_profile: null, target_finish_seconds: null, ...over });
const place = (key: string) => KNOWN_RACES.find((r) => r.key === key)!.placeId;
const race = (over: Partial<RaceConditions> = {}): RaceConditions => ({ place: "Somewhere", terrain: null, climb: null, net: null, downhill: false, weather: null, altitude: 20, shift: 0, startTime: "09:00", startKnown: false, ...over });
const HOT = { start: 27, later: 30, stress: 31, heat: "hot", wet: true, windy: false } as const;
/** A route due north, with a height for each kilometre. */
const gpx = (height: (km: number) => number, km = 42.195, tag = "trkpt") => `<gpx version="1.1">${Array.from({ length: Math.round(km * 20) + 1 }, (_, n) => `<${tag} lat="${(50 + n / 20 / 111.195).toFixed(7)}" lon="-6"><ele>${height(n / 20).toFixed(2)}</ele></${tag}>`).join("")}</gpx>`;

describe("places", () => {
  it("finds towns anywhere, with or without accents, by other names and by country", () => {
    const first = (q: string) => searchPlaces(q)[0]?.label;
    expect(first("dublin")).toBe("Dublin, Ireland"); expect(first("Dublin, Ohio")).toBe("Dublin, Ohio, United States"); expect(first("sao paulo")).toBe("São Paulo, Brazil");
    expect(first("cologne")).toBe("Köln, Germany"); expect(first("longyear")).toMatch(/^Longyearbyen/); expect(searchPlaces("x")).toEqual([]); expect(searchPlaces("zzzzzz")).toEqual([]); expect(searchPlaces("|")).toEqual([]);
  });
  it("tells towns with the same name apart", () => { const all = searchPlaces("la paz").map((p) => p.label + p.hint); expect(new Set(all).size).toBe(all.length); });
  it("knows every race in the catalogue", () => {
    expect(new Set(KNOWN_RACES.map((r) => r.key)).size).toBe(KNOWN_RACES.length);
    for (const r of KNOWN_RACES) { const p = placeById(r.placeId)!; expect(r.place.startsWith(p.name), r.key).toBe(true); expect(climateAt(p, 6), r.key).not.toBeNull(); }
    expect(placeById(999_999_999)).toBeNull();
  });
  it("gives believable weather in both hemispheres and at altitude", () => {
    const noon = (key: string, month: number) => climateAt(placeById(place(key))!, month)!.temperature(12);
    expect(noon("sydney", 1)).toBeGreaterThan(noon("sydney", 7) + 5); expect(noon("berlin", 7)).toBeGreaterThan(noon("berlin", 1) + 10);
    expect(noon("singapore", 12)).toBeGreaterThan(25); expect(placeById(place("mexico-city"))!.altitude).toBeGreaterThan(2100);
  });
});

describe("race conditions", () => {
  it("knows nothing until it is told something", () => { expect(raceConditions(goal(), "Europe/Dublin")).toBeNull(); expect(raceConditions(goal({ course_terrain: "hilly" }), "Europe/Dublin")).toMatchObject({ terrain: "hilly", weather: null, altitude: null, shift: null }); });
  it("works out the time difference on race day, across daylight saving and the date line", () => {
    const shift = (key: string, date: string, home: string) => raceConditions(goal({ race_place_id: place(key), race_date: date }), home)!.shift;
    expect(shift("new-york", "2027-11-07", "Europe/Dublin")).toBe(-5); expect(shift("tokyo", "2027-03-07", "Europe/Dublin")).toBe(9); expect(shift("dublin", "2027-10-31", "Europe/Dublin")).toBe(0);
    expect(shift("sydney", "2027-08-29", "Pacific/Honolulu")).toBe(-4); expect(shift("berlin", "2027-09-26", "not a zone")).toBeNull(); expect(utcOffset("Asia/Kolkata", "2027-01-17")).toBe(5.5);
    expect(homeClock("09:00", 9)).toBe("00:00"); expect(homeClock("09:00", -5)).toBe("14:00"); expect(homeClock("07:15", 5.5)).toBe("01:45");
  });
  it("sees Singapore as hot and London in April as not", () => {
    expect(raceConditions(goal({ race_place_id: place("singapore"), race_date: "2027-12-05" }), "Europe/Dublin")!.weather!.heat).toBe("hot");
    expect(["cool", "mild"]).toContain(raceConditions(goal({ race_place_id: place("london"), race_date: "2027-04-25" }), "Europe/Dublin")!.weather!.heat);
  });
  it("adds time only for what the race has", () => {
    expect(conditionCosts(race(), 14400)).toEqual([]);
    expect(conditionCosts(race({ weather: HOT, altitude: 2240 }), 14400).map((c) => c.label)).toEqual(["heat", "altitude"]);
    expect(conditionCosts(race({ altitude: 2000 }), 14400)[0].seconds).toBe(780);
  });
});

describe("course files", () => {
  it("reads heights and climb, and ignores jitter", () => {
    const c = parseCourse(gpx((km) => 50 + 40 * Math.sin((km / 42.195) * Math.PI * 4))); // two climbs of 80 m between troughs
    expect(c.heights).toHaveLength(44); expect(c.up).toBeGreaterThan(140); expect(c.up).toBeLessThan(170); expect(terrainOf(parseCourse(gpx(() => 10)))).toBe("flat"); expect(parseCourse(gpx(() => 10, 42.4, "rtept")).up).toBe(0);
  });
  it("explains files it cannot use", () => {
    expect(() => parseCourse("hello")).toThrow(CourseError); expect(() => parseCourse(gpx(() => 10, 21.1))).toThrow(/21.1 km/); expect(() => parseCourse(gpx(() => 10).replace(/<ele>[^<]*<\/ele>/g, ""))).toThrow(/not its heights/);
    expect(() => parseCourse(`<!DOCTYPE x>${gpx(() => 10)}`)).toThrow(/do not accept/);
  });
  it("moves time from descents to climbs without changing the finish", () => {
    const c = parseCourse(gpx((km) => (km < 20 ? 100 : km < 30 ? 100 + (km - 20) * 20 : 300))), flat = splits(14400, "even"), hilly = splits(14400, "even", 5, c), pace = (r: typeof flat, km: number) => r.find((x) => x.km === km)!.pace;
    expect(hilly.at(-1)!.elapsed).toBe(14400); expect(pace(hilly, 25)).toBeGreaterThan(pace(flat, 25) + 20); expect(pace(hilly, 10)).toBeLessThan(pace(flat, 10));
    expect(hilly.find((x) => x.km === 30)!.climb).toBeGreaterThanOrEqual(98); expect(flat[0].climb).toBeNull(); expect(courseCost(c)).toBeGreaterThan(0.01); expect(courseFactor(c)(42.1)).toBeCloseTo(1, 2);
    expect(slopeFactor(0)).toBe(1); expect(slopeFactor(0.05)).toBeGreaterThan(1.2); expect(slopeFactor(-0.05)).toBeGreaterThan(0.85);
  });
});

describe("a plan for one particular race", () => {
  const LEVELS = ["beginner", "novice", "intermediate", "advanced"] as const, tough = race({ terrain: "hilly", climb: 400, net: -140, downhill: true, weather: HOT, altitude: 2240, shift: 9 });
  it("changes what sessions practise, never how far or how hard the weeks are", () => {
    for (const experience of LEVELS) for (const limitation of ["none", "managing"] as const) {
      const base = { experience, limitation, weeklyKm: 38 }, plain = generatePlan(runner(base)), tuned = generatePlan(runner({ ...base, goal: { race: tough } }));
      const shape = (p: typeof plain) => p.workouts.map((w) => [w.scheduled_date, w.target_distance, QUALITY_TYPES.has(w.workout_type)]);
      expect(shape(tuned), `${experience} ${limitation}`).toEqual(shape(plain));
      const hills = tuned.workouts.filter((w) => w.workout_type === "hills" && w.phase === "specific").length;
      if (experience === "beginner" || limitation !== "none") expect(hills).toBe(0); else expect(hills).toBeGreaterThan(0);
    }
  });
  it("rehearses race morning once, practises for heat only near the race, and explains itself", () => {
    const p = generatePlan(runner({ goal: { race: tough } })), text = (s: string) => p.workouts.filter((w) => w.coaching_notes.includes(s));
    expect(p.workouts.filter((w) => w.title === "Long run: race rehearsal")).toHaveLength(1);
    const heat = text("Heat practice"); expect(heat.length).toBeGreaterThan(0); expect(heat.every((w) => w.scheduled_date >= "2027-05-07" && w.workout_type === "easy")).toBe(true);
    expect(p.assessment.raceFocus!.length).toBeGreaterThanOrEqual(4); expect(p.workouts.at(-1)!.main_set).toMatch(/altitude/);
    expect(generatePlan(runner({ limitation: "managing", goal: { race: tough } })).workouts.some((w) => /Heat practice|Choose a route with climbs/.test(w.coaching_notes))).toBe(false);
  });
  it("leaves plans alone when nothing is known", () => { const p = generatePlan(runner()); expect(p.assessment.raceFocus).toEqual([]); expect(p.workouts.some((w) => /rehearsal/.test(w.title))).toBe(false); });
  it("shows altitude in feet for runners who use miles", () => expect(localiseText("At 2240 m run 5 km, then 6 × 800 m.", "imperial")).toBe("At 7,349 ft run 3.1 mi, then 6 × 800 m."));
});

describe("race guide", () => {
  it("only includes steps this race needs", () => {
    const titles = (r: RaceConditions) => raceCountdown(r, "2027-05-23", "metric").map((s) => s.title).join("|");
    expect(titles(race())).not.toMatch(/heat|hills|arrive|Arrive/); expect(titles(race({ terrain: "hilly", weather: HOT, altitude: 2240, shift: 9 }))).toMatch(/hills.*arrive.*heat.*Arrive/);
    const dates = raceCountdown(race({ shift: 9 }), "2027-05-23", "metric").map((s) => s.date); expect(dates).toEqual([...dates].sort()); expect(dates).toContain("2027-05-13");
  });
  it("says when something is not known", () => { const f = raceFacts(race({ altitude: null, shift: null }), "metric", "May"); expect(f.map((x) => x.value)).toEqual(["Not set", "Not known"]); });
});
