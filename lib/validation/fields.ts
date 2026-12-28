import { z } from "zod";
import { isDate } from "@/lib/training/dates";
import { distanceUnit, formatClock, fromDisplayDistance, fromDisplayPace, parseClock, toDisplayDistance, toDisplayPace, type Units } from "@/lib/units";

/** Field builders. Each takes the string a person typed and yields a canonical value, or null when left blank. */
type Convert = (n: number) => number;
const same: Convert = (n) => n;
const text = z.string().trim();

export function num(label: string, min: number, max: number, unit = "", convert: Convert = same, integer = false) {
  return text.transform((s, ctx) => {
    if (!s) return null;
    const n = Number(s.replace(",", "."));
    if (!Number.isFinite(n) || (integer && !Number.isInteger(n))) { ctx.addIssue({ code: "custom", message: `Enter ${label} as a ${integer ? "whole " : ""}number.` }); return z.NEVER; }
    if (n < min || n > max) { ctx.addIssue({ code: "custom", message: `${label[0].toUpperCase()}${label.slice(1)} should be between ${min} and ${max}${unit ? ` ${unit}` : ""}.` }); return z.NEVER; }
    return convert(n);
  });
}
export const required = <T>(schema: z.ZodType<T | null, string>, message: string) =>
  schema.transform((v, ctx) => { if (v === null) { ctx.addIssue({ code: "custom", message }); return z.NEVER; } return v as T; });

export function clock(label: string, minSeconds: number, maxSeconds: number, example: string, convert: Convert = same) {
  return text.transform((s, ctx) => {
    if (!s) return null;
    const v = parseClock(s);
    if (v === null) { ctx.addIssue({ code: "custom", message: `Enter ${label} like ${example}.` }); return z.NEVER; }
    if (v < minSeconds || v > maxSeconds) { ctx.addIssue({ code: "custom", message: `${label[0].toUpperCase()}${label.slice(1)} should be between ${formatClock(minSeconds)} and ${formatClock(maxSeconds)}.` }); return z.NEVER; }
    return convert(v);
  });
}
export const optionalText = (max: number) => text.max(max, `Keep this under ${max} characters.`).transform((s) => s || null);
export const date = (message = "Choose a date.") => text.refine(isDate, message);
export const optionalDate = text.refine((s) => !s || isDate(s), "Choose a valid date.").transform((s) => s || null);
export const oneOf = <const T extends readonly [string, ...string[]]>(values: T, message = "Choose an option.") => z.enum(values, { error: message });
export const optionalOneOf = <const T extends readonly [string, ...string[]]>(values: T) =>
  z.union([z.literal(""), z.enum(values)]).transform((v) => (v === "" ? null : v) as T[number] | null);

/** Unit-aware variants. Bounds are metric; messages use the runner's units. */
export const distance = (label: string, minKm: number, maxKm: number, u: Units) =>
  num(label, Math.ceil(toDisplayDistance(minKm, u)), Math.round(toDisplayDistance(maxKm, u)), distanceUnit(u), (n) => Math.round(fromDisplayDistance(n, u) * 100) / 100);
export const pace = (label: string, u: Units) =>
  clock(label, Math.round(toDisplayPace(150, u)), Math.round(toDisplayPace(780, u)), u === "metric" ? "5:45" : "9:15", (n) => Math.round(fromDisplayPace(n, u)));

/** Canonical value to the string shown in an input. */
const str = (n: number | null | undefined, dp = 1) => (n == null ? "" : String(Number(n.toFixed(dp))));
export const show = {
  num: str,
  distance: (km: number | null | undefined, u: Units) => str(km == null ? null : toDisplayDistance(km, u)),
  pace: (s: number | null | undefined, u: Units) => (s == null ? "" : formatClock(toDisplayPace(s, u))),
  clock: (s: number | null | undefined) => (s == null ? "" : formatClock(s)),
};
