import type { ExperienceLevel, IntensityPreference } from "./types";

/**
 * Every tunable rule in the engine lives here so a coach can review it in one place.
 * Values are deliberately conservative. Changing one changes only newly generated plans.
 */
export const ENGINE = {
  marathonKm: 42.195,
  minRunDays: 3,
  minRunKm: 3,
  absoluteMinWeeks: 8,
  minWeeksLowBase: 12,
  /** Below this weekly base a runner needs the longer minimum. */
  lowBaseKm: 20,
  raceEvidenceMaxDays: 365,

  /** Week-on-week growth between loading weeks. Recovery weeks are not counted. */
  growth: { beginner: 0.06, novice: 0.065, intermediate: 0.07, advanced: 0.07 } satisfies Record<ExperienceLevel, number>,
  /** At low volume a percentage is meaninglessly small, so allow this many km per loading week instead. */
  minGrowthKm: { conservative: 2, balanced: 2.5, ambitious: 3 } satisfies Record<IntensityPreference, number>,
  growthPreference: { conservative: -0.02, balanced: 0, ambitious: 0.01 } satisfies Record<IntensityPreference, number>,
  growthCautionPenalty: 0.015,
  /** Hard ceiling used by the validator for any loading week against the biggest of the previous four weeks. */
  maxWeeklyIncrease: 0.12,
  maxWeeklyIncreaseKm: 5,

  assumedWeeklyKm: { beginner: 12, novice: 20, intermediate: 32, advanced: 48 } satisfies Record<ExperienceLevel, number>,
  peakWeeklyKm: { beginner: 48, novice: 58, intermediate: 74, advanced: 100 } satisfies Record<ExperienceLevel, number>,
  absolutePeakKm: 130,
  maxRuns: { beginner: 4, novice: 4, intermediate: 5, advanced: 6 } satisfies Record<ExperienceLevel, number>,

  recoveryWeekEvery: 4,
  recoveryWeekEveryCautious: 3,
  recoveryWeekFactor: 0.78,
  taperFactors: { long: [0.76, 0.56], short: [0.62] },
  raceWeekFactor: 0.3,

  longRun: {
    capKm: 32,
    capSeconds: { beginner: 3.25 * 3600, novice: 3.25 * 3600, intermediate: 3 * 3600, advanced: 3 * 3600 } satisfies Record<ExperienceLevel, number>,
    maxStepKm: 2.5,
    maxStepShare: 0.15,
    /** Largest share of the week the long run may take, by runs per week. */
    share: { 3: 0.58, 4: 0.52, 5: 0.42, 6: 0.36 } as Record<number, number>,
  },

  assumedEasyPace: { beginner: 450, novice: 405, intermediate: 360, advanced: 320 } satisfies Record<ExperienceLevel, number>,

  /** Fractions of VO2max velocity used to turn a race result into training ranges. */
  zones: {
    recovery: [0.55, 0.62], easy: [0.62, 0.72], tempo: [0.82, 0.86], threshold: [0.86, 0.9], interval: [0.95, 1.0],
  },
  /** A goal pace is used for sessions only if it is within this margin of current predicted fitness. */
  goalPaceTolerance: 0.03,

  adapt: {
    lowReadiness: 40,
    missedShareForReset: 0.5,
    resetVolumeFactor: 0.8,
    strugglingVolumeFactor: 0.9,
    improvingPaceGain: 0.01,
  },
} as const;
