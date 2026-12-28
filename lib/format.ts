const FORMATS = {
  short: { weekday: "short", day: "numeric", month: "short" }, medium: { day: "numeric", month: "short", year: "numeric" }, long: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
  day: { day: "numeric", month: "short" }, month: { month: "long", year: "numeric" }, weekday: { weekday: "long", day: "numeric", month: "long" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;
/** Formats a calendar date. Always UTC, because these strings have no time zone. */
export const formatDate = (d: string, style: keyof typeof FORMATS = "medium") => new Intl.DateTimeFormat("en-GB", { ...FORMATS[style], timeZone: "UTC" }).format(new Date(`${d.slice(0, 10)}T00:00:00Z`));
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export function relativeTime(iso: string, now = Date.now()) {
  const m = Math.round((now - Date.parse(iso)) / 60000);
  return m < 1 ? "Just now" : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : m < 10080 ? `${plural(Math.floor(m / 1440), "day")} ago` : formatDate(iso, "day");
}
