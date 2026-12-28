import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { KIND, KindIcon, PHASE, Status, statusOf } from "@/components/training/kind";
import { WorkoutActions } from "@/components/training/workout-actions";
import { Card, Metric, Notice, Tag } from "@/components/ui/surface";
import { requireOnboarded } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { must } from "@/lib/services/profile";
import { asWorkout, loadActivities } from "@/lib/services/training";
import { sourceName } from "@/lib/metrics";
import { syncedRunFor } from "@/lib/training/stats";
import { track } from "@/lib/telemetry";
import { RUN_TYPES } from "@/lib/training/types";
import { formatDistance, formatDuration, formatPace, formatPaceRange, localiseText } from "@/lib/units";
import { show } from "@/lib/validation/fields";
import { PAIN_LABEL } from "@/lib/validation/training";

export const metadata: Metadata = { title: "Workout" };
const PURPOSE = { easy: "endurance", moderate: "control at a steady effort", hard: "fitness at a demanding effort", rest: "recovery" } as const;

export default async function Page({ params }: PageProps<"/app/workout/[id]">) {
  const { db, user, units, today } = await requireOnboarded(), { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [row, result, consent, plan] = await Promise.all([
    must(db.from("workouts").select("*").eq("id", id).eq("user_id", user.id).maybeSingle()), must(db.from("workout_results").select("*").eq("workout_id", id).maybeSingle()),
    must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "health_data").maybeSingle()), must(db.from("training_plans").select("id, status").eq("user_id", user.id).eq("status", "active").maybeSingle()),
  ]);
  if (!row) notFound();
  const w = asWorkout(row), t = (s: string) => localiseText(s, units), isRun = RUN_TYPES.has(w.workout_type), rest = w.workout_type === "rest", status = statusOf(w, today);
  // A run from a watch or a file on this day fills in the form. The runner still checks it and saves it.
  const synced = !result && isRun && w.scheduled_date <= today ? syncedRunFor(await loadActivities({ db, user }, w.scheduled_date), w.scheduled_date, w.target_distance) : null;
  await track(user.id, "workout_viewed", { type: w.workout_type });
  const pace = formatPaceRange(w.target_pace_min, w.target_pace_max, units);
  const parts = [{ label: "Warm-up", text: t(w.warmup) }, { label: "Main workout", text: t(w.main_set) }, ...(w.recovery_intervals ? [{ label: "Recovery between efforts", text: t(w.recovery_intervals) }] : []), { label: "Cool-down", text: t(w.cooldown) }].filter((p) => p.text);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href={`/app/calendar?date=${w.scheduled_date}`} className="inline-flex min-h-11 items-center gap-2 text-[15px] text-soft hover:text-ink"><ArrowLeft className="size-4" aria-hidden />Calendar</Link>
      <header>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-soft"><span>{formatDate(w.scheduled_date, "weekday")}</span>{!rest && <Status status={status} />}{w.adjusted && <Tag>Adjusted</Tag>}</p>
        <h1 className="mt-2 flex items-center gap-3 text-3xl font-bold tracking-tight sm:text-4xl"><KindIcon type={w.workout_type} className="size-8" />{w.title}</h1>
        <p className="mt-3 max-w-prose text-soft">{t(w.description)}</p>
        <p className="mt-2 text-sm text-soft">{KIND[w.workout_type].label}, building {PURPOSE[w.intensity]}. Week {w.week_number}, {PHASE[w.phase].label.toLowerCase()}.</p>
      </header>
      {!rest && (
        <WorkoutActions id={w.id} units={units} health={Boolean(consent?.granted)} isRun={isRun} isEasy={w.intensity === "easy"} isRace={w.workout_type === "race"} when={w.scheduled_date < today ? "past" : w.scheduled_date === today ? "today" : "future"} logged={Boolean(result)} editable={!result && plan?.id === row.plan_id} parts={parts} synced={synced ? sourceName(synced.source, synced.device) : null}
          defaults={{ completion_status: (result?.completion_status as "completed") ?? "completed", distance: show.distance(result ? result.actual_distance : (synced?.km ?? w.target_distance), units), duration: show.clock(result ? result.actual_duration_seconds : synced?.seconds), heart_rate: show.num(result ? result.average_heart_rate : synced?.hr), perceived_effort: result?.perceived_effort ?? null, pain_reported: (result?.pain_reported as "none") ?? "none", notes: result?.notes ?? "" }} />
      )}
      {w.scheduled_date > today && !rest && <p className="text-sm text-soft">You can log this session on the day.</p>}

      {result && (
        <Card aria-label="Your result"><h2 className="text-lg font-semibold">Your result</h2>
          {result.completion_status === "skipped" ? <p className="mt-2 text-soft">You skipped this one. It is not added back later.</p> : (
            <dl className="mt-4 grid grid-cols-2 gap-5 sm:grid-cols-4">
              {result.actual_distance ? <Metric label="Distance" value={formatDistance(result.actual_distance, units, 2)} /> : null}<Metric label="Time" value={show.clock(result.actual_duration_seconds) || "–"} />
              {result.actual_distance && result.actual_duration_seconds ? <Metric label="Average pace" value={formatPace(result.actual_duration_seconds / result.actual_distance, units)} /> : null}
              <Metric label="Effort" value={result.perceived_effort ? `${result.perceived_effort} / 10` : "–"} />{result.average_heart_rate && <Metric label="Average heart rate" value={`${result.average_heart_rate} bpm`} />}
              {result.pain_reported !== "none" && <Metric className="col-span-2" label="Pain" value={<span className="text-base font-semibold">{PAIN_LABEL[result.pain_reported as "niggle"].label}</span>} />}
            </dl>
          )}
          {result.notes && <p className="mt-4 border-t pt-4 text-[15px] whitespace-pre-line text-soft">{result.notes}</p>}
        </Card>
      )}

      {!rest && (
        <Card aria-label="Targets">
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
            {w.target_distance && <Metric label="Distance" value={formatDistance(w.target_distance, units)} />}
            {w.target_duration_seconds && <Metric label="Estimated time" value={formatDuration(w.target_duration_seconds)} />}
            {pace && <Metric label="Target pace" value={pace} note="Estimated" />}
            {w.effort_min && <Metric label="Effort" value={`${w.effort_min}${w.effort_max && w.effort_max !== w.effort_min ? ` to ${w.effort_max}` : ""} / 10`} />}
            {w.hr_min && <Metric label="Heart rate" value={`${w.hr_min}–${w.hr_max} bpm`} note="Estimated" />}
          </dl>
          {pace && <p className="mt-5 border-t pt-4 text-sm text-soft">If pace and effort disagree, go by effort. Heat, hills, wind and tiredness all make a given pace harder.</p>}
        </Card>
      )}
      <Card><h2 className="text-lg font-semibold">The session</h2>
        <ol className="mt-4 divide-y">{parts.map((p) => <li key={p.label} className="grid gap-1 py-4 first:pt-0 last:pb-0 sm:grid-cols-[180px_1fr] sm:gap-6"><h3 className="font-medium">{p.label}</h3><p className="text-[17px] leading-relaxed">{p.text}</p></li>)}</ol>
      </Card>
      {w.coaching_notes && <Card><h2 className="text-lg font-semibold">Coaching notes</h2><p className="mt-2 leading-relaxed text-soft">{t(w.coaching_notes)}</p></Card>}
      {!rest && <Notice tone="warning" title="Stay safe">Stop if you have chest pain, feel faint or are unusually breathless, and get medical help. Stop for any pain that changes how you run. Be visible in low light, and carry water in the heat.</Notice>}
    </div>
  );
}
