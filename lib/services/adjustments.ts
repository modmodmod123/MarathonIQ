import type { AdjustmentView } from "@/components/dashboard/adjustment";
import { formatDate } from "@/lib/format";
import type { Change, StoredWorkout } from "@/lib/training/adapt";
import type { AdjustmentRow } from "./training";

/** Describes a proposed change in words, so runners always see exactly what they are agreeing to. */
export function describeAdjustment(a: AdjustmentRow, workouts: StoredWorkout[]): AdjustmentView {
  const byId = new Map(workouts.map((w) => [w.id, w])), lines = new Map<string, string>();
  for (const c of a.changes as unknown as Change[]) {
    const w = byId.get(c.workoutId);
    if (!w) continue;
    const when = `${formatDate(w.scheduled_date, "short")}, ${w.title}`;
    const text = c.type === "move" ? `moves to ${formatDate(c.toDate, "short")}` : c.type === "rest" ? "becomes a rest day" : c.type === "make_easy" ? "becomes an easy run" : c.type === "scale" ? `${Math.round((1 - c.factor) * 100)}% shorter` : c.factor < 1 ? "about 1% faster pace" : "slightly slower pace";
    lines.set(w.id, lines.has(w.id) ? `${lines.get(w.id)}, ${text}` : `${when}: ${text}`);
  }
  return { id: a.id, level: a.level, title: a.title, reason: a.reason, source: a.source, lines: [...lines.values()] };
}
