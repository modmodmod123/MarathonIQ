import { NextResponse } from "next/server";
import { getUserId, requireOnboarded } from "@/lib/auth";
import { loadActivities } from "@/lib/services/training";
import { sourceName } from "@/lib/metrics";
import { allowed } from "@/lib/telemetry";
import { addDays } from "@/lib/training/dates";
import { toCsv } from "@/lib/training/report";
import { sessionLoad } from "@/lib/training/stats";
import { distanceUnit, toDisplayDistance } from "@/lib/units";

/** The last eight weeks of logged sessions as a spreadsheet file. Private notes and pain reports are left out, because reports get shared. */
export async function GET() {
  const user = await getUserId();
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const runner = await requireOnboarded(), { today, units, limits } = runner;
  if (limits.analytics_level !== "advanced") return NextResponse.json({ error: "The training report is part of Elite." }, { status: 402 });
  if (!(await allowed(`report_csv:${user.id}`, 30, 3600))) return NextResponse.json({ error: "Too many downloads. Please try again in an hour." }, { status: 429 });
  const rows = (await loadActivities(runner, addDays(today, -55))).filter((a) => a.date <= today);
  const csv = toCsv([["Date", "Session", `Distance (${distanceUnit(units)})`, "Time (minutes)", "Average heart rate", "Effort (1-10)", "Load", "Source"], ...rows.map((a) => [a.date, a.title, a.km && Math.round(toDisplayDistance(a.km, units) * 100) / 100, a.seconds && Math.round(a.seconds / 6) / 10, a.hr, a.rpe, sessionLoad(a), [a, ...(a.also ?? [])].map((x) => sourceName(x.source, x.device)).join(" and ")])]);
  return new NextResponse(`\uFEFF${csv}`, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="training-report-${today}.csv"`, "cache-control": "no-store" } });
}
