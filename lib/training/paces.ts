import { formatDate } from "@/lib/format";
import { ENGINE } from "./config";
import { diffDays } from "./dates";
import type { MarathonPrediction, PaceRange, PaceSet, RaceDistance, RacePerformance, RunnerInput } from "./types";

export const RACE_KM: Record<RaceDistance, number> = { "5k": 5, "10k": 10, half: 21.0975, marathon: 42.195 };
export const RACE_LABEL: Record<RaceDistance, string> = { "5k": "5K", "10k": "10K", half: "half marathon", marathon: "marathon" };

/**
 * Daniels and Gilbert running-economy equations: oxygen cost at a velocity, and the fraction of
 * VO2max that can be held for a given time. Together they convert a race into a fitness value.
 */
const oxygenCost = (metresPerMin: number) => -4.6 + 0.182258 * metresPerMin + 0.000104 * metresPerMin ** 2;
const sustainableFraction = (min: number) => 0.8 + 0.1894393 * Math.exp(-0.012778 * min) + 0.2989558 * Math.exp(-0.1932605 * min);

export function fitnessFromRace(km: number, seconds: number) {
  const min = seconds / 60;
  return oxygenCost((km * 1000) / min) / sustainableFraction(min);
}
/** Pace (sec/km) at a fraction of the fitness value. */
export function paceAtFraction(fitness: number, fraction: number) {
  const vo2 = fitness * fraction;
  const v = (-0.182258 + Math.sqrt(0.182258 ** 2 + 4 * 0.000104 * (vo2 + 4.6))) / (2 * 0.000104);
  return Math.round(60_000 / v);
}
const round5 = (s: number) => Math.round(s / 5) * 5;

/** Reject typing mistakes and physiologically impossible results. */
export function isPlausibleRace(distance: RaceDistance, seconds: number) {
  const pace = seconds / RACE_KM[distance];
  const fastest = { "5k": 150, "10k": 155, half: 160, marathon: 168 }[distance];
  return pace >= fastest && pace <= 780;
}

const recentRaces = (races: RacePerformance[], today: string) =>
  races.filter((r) => {
    const age = diffDays(r.date, today);
    return age >= 0 && age <= ENGINE.raceEvidenceMaxDays && isPlausibleRace(r.distance, r.seconds);
  });

/** Strongest evidence of current fitness: best result of the last 12 months, discounted slowly for age. */
export function bestEvidence(races: RacePerformance[], today: string) {
  let best: { race: RacePerformance; fitness: number } | null = null;
  for (const race of recentRaces(races, today)) {
    const fitness = fitnessFromRace(RACE_KM[race.distance], race.seconds) * (1 - 0.00015 * diffDays(race.date, today));
    if (!best || fitness > best.fitness) best = { race, fitness };
  }
  return best;
}

/**
 * Marathon estimate. Uses Riegel's T2 = T1 * (D2/D1)^k, with k rising as training volume falls,
 * because short-race speed overstates marathon ability for lightly trained runners.
 */
export function predictMarathon(input: Pick<RunnerInput, "races" | "today" | "weeklyKm" | "recentLoggedWeeklyKm" | "longestKm" | "recentLoggedLongestKm">): MarathonPrediction | null {
  const weekly = input.recentLoggedWeeklyKm ?? input.weeklyKm;
  const longest = Math.max(input.recentLoggedLongestKm ?? 0, input.longestKm ?? 0) || null;
  const candidates = recentRaces(input.races, input.today).map((race) => {
    const ageDays = diffDays(race.date, input.today);
    // Closer in distance beats closer in time, but both count.
    const relevance = { "5k": 1, "10k": 2, half: 3.4, marathon: 4 }[race.distance] - ageDays / 180;
    return { race, ageDays, relevance };
  }).sort((a, b) => b.relevance - a.relevance);
  const top = candidates[0];
  if (!top) return null;

  const volume = Math.min(70, Math.max(15, weekly ?? 25));
  const exponent = 1.06 + ((70 - volume) / 55) * 0.07;
  const seconds = top.race.distance === "marathon"
    ? top.race.seconds
    : top.race.seconds * (ENGINE.marathonKm / RACE_KM[top.race.distance]) ** exponent;

  const factors: string[] = [`Your ${RACE_LABEL[top.race.distance]} result from ${top.race.date}`];
  let points = { "5k": 0, "10k": 1, half: 2, marathon: 3 }[top.race.distance];
  if (top.ageDays > 180) { points -= 1; factors.push("That result is more than six months old, which widens the range"); }
  if (weekly == null) factors.push("Weekly distance is unknown, so endurance is assumed to be modest");
  else if (weekly >= 50) { points += 1; factors.push(`Weekly distance of about ${Math.round(weekly)} km supports marathon endurance`); }
  else factors.push(`Weekly distance of about ${Math.round(weekly)} km limits how well shorter-race speed carries over`);
  if (longest != null && longest >= 26) { points += 1; factors.push(`Longest recent run of ${Math.round(longest)} km`); }
  else factors.push(longest == null ? "No recent long run on record" : `Longest recent run is ${Math.round(longest)} km, so late-race endurance is unproven`);

  const confidence = points >= 4 ? "high" : points >= 2 ? "medium" : "low";
  const [down, up] = { high: [0.02, 0.03], medium: [0.03, 0.06], low: [0.04, 0.1] }[confidence];
  const low = Math.round((seconds * (1 - down)) / 60) * 60;
  const high = Math.round((seconds * (1 + up)) / 60) * 60;
  return {
    seconds: Math.round(seconds), low, high,
    paceMin: Math.round(low / ENGINE.marathonKm), paceMax: Math.round(high / ENGINE.marathonKm),
    confidence, factors, basedOn: top.race,
  };
}

export function buildPaces(input: RunnerInput, prediction: MarathonPrediction | null): PaceSet {
  const evidence = bestEvidence(input.races, input.today);
  if (evidence && prediction) {
    const range = ([slow, fast]: readonly [number, number] | readonly number[]): PaceRange => ({
      min: round5(paceAtFraction(evidence.fitness, fast)), max: round5(paceAtFraction(evidence.fitness, slow)),
    });
    const z = ENGINE.zones;
    // Train at goal pace only when current fitness supports it. Otherwise train at current marathon fitness.
    const goalPace = input.goal.targetSeconds ? input.goal.targetSeconds / ENGINE.marathonKm : null;
    const currentPace = prediction.seconds / ENGINE.marathonKm;
    const usable = goalPace != null && goalPace >= currentPace * (1 - ENGINE.goalPaceTolerance);
    const centre = usable ? goalPace : currentPace;
    const easy = range(z.easy);
    const zones: PaceSet["zones"] = {
      recovery: range(z.recovery), easy,
      marathon: { min: round5(centre * 0.99), max: round5(centre * 1.02) },
      tempo: range(z.tempo), threshold: range(z.threshold), interval: range(z.interval),
    };
    // Low-volume runners can have a marathon pace slower than their "easy" band. Keep easy genuinely easy.
    if (easy.min < centre * 1.05) {
      zones.easy = { min: round5(centre * 1.05), max: round5(Math.max(easy.max, centre * 1.22)) };
      zones.recovery = { min: round5(centre * 1.15), max: round5(Math.max(zones.recovery!.max, centre * 1.32)) };
    }
    // Keep the hard zones in order: threshold is never slower than tempo, nor tempo slower than marathon pace.
    const tempoMax = Math.min(zones.tempo!.max, zones.marathon!.min);
    zones.tempo = { min: Math.min(zones.tempo!.min, tempoMax - 5), max: tempoMax };
    zones.threshold = { min: Math.min(zones.threshold!.min, zones.tempo.min - 5), max: Math.min(zones.threshold!.max, zones.tempo.min) };
    return {
      basis: "race",
      evidence: `Estimated from your ${RACE_LABEL[evidence.race.distance]} on ${formatDate(evidence.race.date, "medium")}`,
      zones, planningEasyPace: Math.round((zones.easy!.min + zones.easy!.max) / 2),
    };
  }
  if (input.typicalPace) {
    const p = input.typicalPace;
    return {
      basis: "typical_pace",
      evidence: "Easy range based on the typical pace you reported. Faster sessions use effort until you add a race result",
      zones: { easy: { min: round5(p), max: round5(p * 1.12) }, recovery: { min: round5(p * 1.06), max: round5(p * 1.2) } },
      planningEasyPace: Math.round(p * 1.05),
    };
  }
  return {
    basis: "none",
    evidence: "No recent race or typical pace on record, so every session is guided by effort",
    zones: {}, planningEasyPace: ENGINE.assumedEasyPace[input.experience],
  };
}

/** Heart-rate ranges by session intensity. Null when there is nothing reliable to base them on. */
export function heartRateRange(input: Pick<RunnerInput, "restingHr" | "maxHr" | "thresholdHr">, zone: PaceZoneKey): { min: number; max: number } | null {
  const lt = input.thresholdHr;
  if (lt && lt.type !== "estimated") {
    const [a, b] = { recovery: [0.65, 0.79], easy: [0.72, 0.85], marathon: [0.86, 0.93], tempo: [0.92, 0.97], threshold: [0.96, 1.01], interval: [0.99, 1.06] }[zone];
    return { min: Math.round(lt.value * a), max: Math.round(lt.value * b) };
  }
  if (input.maxHr && input.maxHr.type !== "estimated" && input.restingHr) {
    const reserve = input.maxHr.value - input.restingHr;
    const [a, b] = { recovery: [0.5, 0.62], easy: [0.58, 0.72], marathon: [0.73, 0.82], tempo: [0.8, 0.86], threshold: [0.84, 0.9], interval: [0.9, 0.97] }[zone];
    return { min: Math.round(input.restingHr + reserve * a), max: Math.round(input.restingHr + reserve * b) };
  }
  return null;
}
export type PaceZoneKey = "recovery" | "easy" | "marathon" | "tempo" | "threshold" | "interval";
