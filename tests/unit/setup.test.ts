import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/training/dates";
import { weeksUntil } from "@/lib/training/programme";
import { programmeFor, safetySchema } from "@/lib/validation/profile";

const TODAY = "2026-12-29", safety = safetySchema({ units: "metric", today: TODAY });
const answers = { date_of_birth: "1990-02-03", health_consent: true, current_limitation: "none", has_injury_history: false };
describe("setup", () => {
  it("chooses the shortest programme that starts training now", () => {
    for (let d = 56; d <= 730; d++) {
      const race = addDays(TODAY, d), weeks = weeksUntil(TODAY, race), n = programmeFor(TODAY, race);
      expect(n >= Math.min(weeks, 52)).toBe(true);
    }
    expect(programmeFor(TODAY, addDays(TODAY, 80))).toBe(12);
  });
  it("needs an injury answer only from runners who share health information", () => {
    expect(safety.safeParse(answers).success).toBe(true);
    expect(safety.safeParse({ ...answers, health_consent: false, current_limitation: "" }).success).toBe(true);
    const both = safety.safeParse({ ...answers, date_of_birth: "", current_limitation: "" });
    expect([...new Set(both.error!.issues.map((i) => i.path[0]))].sort()).toEqual(["current_limitation", "date_of_birth"]);
    expect(safety.safeParse({ ...answers, date_of_birth: "2010-01-01" }).success).toBe(false);
  });
});
