import { formatDistance, type Units } from "@/lib/units";
import type { StoredWorkout } from "./adapt";
import { addDays, diffDays } from "./dates";
import { readiness, type Checkin } from "./readiness";
import { weekSummary, type Activity } from "./stats";
import { QUALITY_TYPES } from "./types";

/** One short, rule-based observation from the latest data. Always says what it is based on. */
export function insight(d: { today: string; workouts: StoredWorkout[]; activities: Activity[]; checkins: Checkin[]; daysToRace: number | null; units: Units }): { text: string; basis: string; ask: string } {
  const { today, workouts } = d, latest = d.checkins[0], r = latest && diffDays(latest.checkin_date, today) <= 1 ? readiness(latest) : null;
  const upcoming = workouts.filter((w) => w.scheduled_date >= today && w.completion_status === "planned"), long = upcoming.find((w) => w.workout_type === "long");
  if (r?.band === "low") return { text: `Your last check-in points to low readiness${r.drivers.length ? `, mostly ${r.drivers.slice(0, 2).join(" and ")}` : ""}. Keep today easy and make sleep the priority tonight.`, basis: "your latest check-in", ask: "I'm feeling run down. How should I handle the next few days?" };
  if (d.daysToRace != null && d.daysToRace >= 0 && d.daysToRace <= 21) return { text: "You are in the taper. Feeling restless or a little flat is common. Trust the work you have done and avoid adding extra.", basis: "days to your race", ask: "What should I focus on during my taper?" };
  const fast = d.activities.filter((a) => a.type === "easy" && a.rpe != null && a.rpe >= 6 && diffDays(a.date, today) <= 14);
  if (fast.length >= 2) return { text: `${fast.length} of your recent easy runs felt like 6 out of 10 or harder. Slow them down until you can chat, so your key sessions have energy behind them.`, basis: "your logged effort over two weeks", ask: "Why do my easy runs feel hard, and what should I change?" };
  if (long && diffDays(today, long.scheduled_date) <= 2 && (long.target_distance ?? 0) >= 16) return { text: `Your ${formatDistance(long.target_distance, d.units)} long run is close. Eat well the day before and practise the fuel you plan to use on race day.`, basis: "your upcoming schedule", ask: "How should I fuel my next long run?" };
  const week = weekSummary(workouts, d.activities, today);
  if (week.percent >= 100 && week.planned > 0) return { text: "You have reached this week's distance. There is no benefit in adding more, so recover well before the next block.", basis: "this week's logged distance", ask: "I've hit my weekly distance. Should I do anything else this week?" };
  const next = upcoming.find((w) => QUALITY_TYPES.has(w.workout_type));
  if (next && diffDays(today, next.scheduled_date) <= 3) return { text: `Your next key session is ${next.title.toLowerCase()}. Keep any run before it relaxed and start the hard part conservatively.`, basis: "your upcoming schedule", ask: `What is the purpose of my ${next.title.toLowerCase()} and how should I pace it?` };
  if (!d.activities.some((a) => a.date >= addDays(today, -28))) return { text: "Log your first run with how hard it felt. That one number is what lets your plan learn from you.", basis: "having no logged runs yet", ask: "How do I judge effort on a scale of 1 to 10?" };
  return { text: "Consistency is doing the work here. Keep easy days easy and protect your long run.", basis: "your training over the last four weeks", ask: "How is my training going so far?" };
}
