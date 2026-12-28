/** Calendar-date arithmetic on YYYY-MM-DD strings. Works in UTC so daylight saving can never shift a day. */
const DAY = 86_400_000;
const parse = (d: string) => Date.parse(`${d}T00:00:00Z`);

export const addDays = (d: string, n: number) => new Date(parse(d) + n * DAY).toISOString().slice(0, 10);
export const diffDays = (from: string, to: string) => Math.round((parse(to) - parse(from)) / DAY);
/** 0 = Monday … 6 = Sunday */
export const weekday = (d: string) => (new Date(parse(d)).getUTCDay() + 6) % 7;
export const mondayOf = (d: string) => addDays(d, -weekday(d));
export const isDate = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(parse(d)) && addDays(d, 0) === d;
export const firstOfMonth = (d: string) => `${d.slice(0, 7)}-01`;
export const addMonths = (d: string, n: number) => {
  const t = new Date(parse(firstOfMonth(d)));
  t.setUTCMonth(t.getUTCMonth() + n);
  return t.toISOString().slice(0, 10);
};
export const ageOn = (dob: string, on: string) => {
  const years = Number(on.slice(0, 4)) - Number(dob.slice(0, 4));
  return on.slice(5) < dob.slice(5) ? years - 1 : years;
};
/** Today in the runner's own time zone, so check-ins and "next workout" flip at their midnight. */
export const todayIn = (timeZone: string, now = new Date()) => {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
};
export const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
