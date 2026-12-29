import "server-only";
import { METRIC_UNIT, type MetricType } from "@/lib/metrics";
import { CONSENT_VERSION } from "@/lib/validation/auth";
import { show } from "@/lib/validation/fields";
import { FITNESS_METRICS, RACES, type StepInput, type StepName, type StepOutput } from "@/lib/validation/profile";
import type { Runner } from "@/lib/auth";
import { knownRace } from "@/lib/race/catalogue";
import { placeById } from "@/lib/race/places";
import type { MeasurementType, RaceDistance } from "@/lib/training/types";
import { admin } from "@/lib/supabase/admin";
import type { Database, Json } from "@/types/database";

type Row<T extends keyof Database["public"]["Tables"]> = Database["public"]["Tables"][T]["Row"];
export type MetricRow = Row<"runner_metrics">;
type Ctx = Pick<Runner, "db" | "user" | "today" | "units" | "profile">;

/** Throws on any database error, so a failed save can never look like success. */
type Reply = { data: unknown; error: { code?: string; message: string } | null };
export async function must<R extends Reply>(q: PromiseLike<R>): Promise<Extract<R, { error: null }>["data"]> {
  const { data, error } = await q;
  if (error) throw Object.assign(new Error("Database request failed"), { code: error.code });
  return data as Extract<R, { error: null }>["data"];
}

export async function loadRunnerData({ db, user, profile }: Ctx) {
  const id = user.id;
  const [background, availability, metrics, races, goal, consents] = await Promise.all([
    must(db.from("runner_background").select("*").eq("user_id", id).maybeSingle()),
    must(db.from("training_availability").select("*").eq("user_id", id).maybeSingle()),
    must(db.from("runner_metrics").select("*").eq("user_id", id).order("recorded_at", { ascending: false }).order("created_at", { ascending: false }).limit(600)),
    must(db.from("race_performances").select("*").eq("user_id", id).order("race_date", { ascending: false })),
    must(db.from("marathon_goals").select("*").eq("user_id", id).eq("is_active", true).maybeSingle()),
    must(db.from("user_consents").select("*").eq("user_id", id)),
  ]);
  const latest: Partial<Record<MetricType, MetricRow>> = {};
  for (const m of metrics) latest[m.metric_type as MetricType] ??= m;
  for (const k of Object.keys(latest) as MetricType[]) if (latest[k]!.cleared) delete latest[k];
  const consent = (t: string) => consents.find((c) => c.consent_type === t)?.granted ?? false;
  return { profile, background, availability, metrics, latest, races, goal, consents, healthConsent: consent("health_data"), aiConsent: consent("ai_coach") };
}
export type RunnerData = Awaited<ReturnType<typeof loadRunnerData>>;

/** Stored data to form values, in the runner's units. */
export function toForm(d: RunnerData, u: Runner["units"]): { [S in StepName]: StepInput<S> } {
  const m = (t: MetricType) => d.latest[t]?.numeric_value;
  return {
    personal: {
      first_name: d.profile.first_name === "Runner" ? "" : d.profile.first_name, date_of_birth: d.profile.date_of_birth ?? "", health_consent: d.healthConsent,
    },
    background: {
      experience_level: (d.background?.experience_level ?? "") as "beginner",
      marathons_completed: show.num(d.background?.marathons_completed), runs_per_week: show.num(d.background?.runs_per_week),
      weekly_distance: show.distance(m("weekly_distance"), u), longest_run: show.distance(m("longest_run"), u), typical_pace: show.pace(m("typical_pace"), u),
      races: Object.fromEntries(RACES.map((r) => { const x = d.races.find((p) => p.distance_type === r); return [r, { time: show.clock(x?.finish_seconds), date: x?.race_date ?? "" }]; })) as Record<RaceDistance, { time: string; date: string }>,
    },
    metrics: Object.fromEntries(FITNESS_METRICS.map((k) => {
      const row = d.latest[k];
      return [k, { value: k === "lactate_threshold_pace" ? show.pace(row?.numeric_value, u) : show.num(row?.numeric_value), how: row?.measurement_type ?? "self_reported", date: row?.recorded_at ?? "" }];
    })) as StepInput<"metrics">,
    recovery: {
      sleep_duration: show.num(m("sleep_duration")), sleep_quality: m("sleep_quality") ?? null, training_fatigue: m("training_fatigue") ?? null,
      current_limitation: (d.healthConsent ? d.background?.current_limitation ?? "" : "none") as "none", has_injury_history: d.background?.has_injury_history ?? false,
    },
    availability: {
      available_days: d.availability?.available_days ?? [], long_run_day: d.availability?.long_run_day ?? (null as unknown as number),
      session_minutes: show.num(d.availability?.session_minutes), long_run_minutes: show.num(d.availability?.long_run_minutes), schedule_constraints: d.availability?.schedule_constraints ?? "",
      strength_access: (d.availability?.strength_access ?? "none") as "none", environment: (d.availability?.environment ?? "outdoor") as "outdoor",
    },
    goal: {
      race_name: d.goal?.race_name ?? "", race_location: d.goal?.race_location ?? "", race_date: d.goal?.race_date ?? "",
      race_key: d.goal?.race_key ?? null, race_place_id: d.goal?.race_place_id ?? null, course_terrain: (d.goal?.course_terrain ?? "") as "", race_start_time: d.goal?.race_start_time ?? "", first_marathon: d.goal?.first_marathon ?? (d.background?.marathons_completed ?? 0) === 0,
      goal_type: (d.goal?.goal_type ?? "") as "finish", target_time: show.clock(d.goal?.target_finish_seconds),
      programme_duration: (d.goal?.programme_duration ?? (null as unknown as 20)) as 20, intensity_preference: (d.goal?.intensity_preference ?? "balanced") as "balanced",
    },
  };
}

type MetricWrite = { type: MetricType; value: number | null; how?: MeasurementType; date?: string | null };
/** Appends to history only when something changed. Clearing a value records that it was cleared. */
async function saveMetrics(ctx: Ctx, d: RunnerData, items: MetricWrite[]) {
  const rows = items.flatMap(({ type, value, how = "self_reported", date }): object[] => {
    const now = d.latest[type];
    if (value == null) return now ? [{ user_id: ctx.user.id, metric_type: type, unit: METRIC_UNIT[type], cleared: true, recorded_at: ctx.today }] : [];
    // Values pass through display units, so ignore differences smaller than rounding.
    const same = now?.numeric_value != null && Math.abs(now.numeric_value - value) < 0.06 && now.measurement_type === how && (!date || date === now.recorded_at);
    return same ? [] : [{ user_id: ctx.user.id, metric_type: type, unit: METRIC_UNIT[type], numeric_value: value, measurement_type: how, recorded_at: date ?? ctx.today, source: "manual" as const }];
  }) as Database["public"]["Tables"]["runner_metrics"]["Insert"][];
  if (rows.length) await must(ctx.db.from("runner_metrics").insert(rows));
}

/** Saves one step. Health fields are stored only while the runner's explicit consent is in place. */
export async function saveStep<S extends StepName>(ctx: Ctx, step: S, value: StepOutput<S>) {
  const d = await loadRunnerData(ctx);
  const id = ctx.user.id, { db } = ctx;
  switch (step) {
    case "personal": {
      const v = value as StepOutput<"personal">, health = v.health_consent;
      if (health !== d.healthConsent || !d.consents.some((c) => c.consent_type === "health_data")) {
        await must(db.from("user_consents").upsert({ user_id: id, consent_type: "health_data", granted: health, consent_version: CONSENT_VERSION }, { onConflict: "user_id,consent_type" }));
      }
      if (!health) await eraseHealthData(ctx);
      await must(db.from("profiles").update({
        first_name: v.first_name, date_of_birth: v.date_of_birth,
      }).eq("user_id", id));
      return;
    }
    case "background": {
      const v = value as StepOutput<"background">;
      await must(db.from("runner_background").upsert({ user_id: id, experience_level: v.experience_level, marathons_completed: v.marathons_completed, runs_per_week: v.runs_per_week }, { onConflict: "user_id" }));
      await saveMetrics(ctx, d, [{ type: "weekly_distance", value: v.weekly_distance }, { type: "longest_run", value: v.longest_run }, { type: "typical_pace", value: v.typical_pace }]);
      for (const r of RACES) {
        const { time, date } = v.races[r], shown = d.races.find((p) => p.distance_type === r);
        // The form edits the newest result per distance. Older ones stay as history.
        if (shown && (time == null || shown.race_date !== date)) await must(db.from("race_performances").delete().eq("id", shown.id).eq("user_id", id));
        if (time != null && date) await must(db.from("race_performances").upsert({ user_id: id, distance_type: r, finish_seconds: time, race_date: date }, { onConflict: "user_id,distance_type,race_date" }));
      }
      return;
    }
    case "metrics": {
      if (!d.healthConsent) return;
      const v = value as StepOutput<"metrics">;
      await saveMetrics(ctx, d, FITNESS_METRICS.map((k) => ({ type: k, value: v[k].value, how: v[k].how, date: v[k].date })));
      return;
    }
    case "recovery": {
      const v = value as StepOutput<"recovery">, h = d.healthConsent;
      await must(db.from("runner_background").upsert({
        user_id: id, current_limitation: h ? v.current_limitation : null, has_injury_history: h ? v.has_injury_history : null,
      }, { onConflict: "user_id" }));
      if (h) await saveMetrics(ctx, d, [{ type: "sleep_duration", value: v.sleep_duration }, { type: "sleep_quality", value: v.sleep_quality }, { type: "training_fatigue", value: v.training_fatigue }]);
      return;
    }
    case "availability":
      await must(db.from("training_availability").upsert({ user_id: id, ...(value as StepOutput<"availability">) }, { onConflict: "user_id" }));
      return;
    case "goal": {
      const { target_time, ...v } = value as StepOutput<"goal">;
      const place = placeById(v.race_place_id), row = { ...v, target_finish_seconds: target_time, race_place_id: place?.id ?? null, race_key: knownRace(v.race_key)?.key ?? null };
      // A course file belongs to one race and to the terrain it showed. Changing either means it no longer applies.
      const sameCourse = d.goal && d.goal.race_name === v.race_name && d.goal.race_place_id === row.race_place_id && d.goal.course_terrain === (v.course_terrain ?? null);
      // Once a race has been run it stays as history, and the next marathon gets a goal and race-day plan of its own.
      if (d.goal && d.goal.race_date < ctx.today && v.race_date > ctx.today) {
        await must(db.from("marathon_goals").update({ is_active: false }).eq("id", d.goal.id).eq("user_id", id));
        await must(db.from("marathon_goals").insert({ user_id: id, ...row }));
      } else if (d.goal) await must(db.from("marathon_goals").update(sameCourse ? row : { ...row, course_profile: null }).eq("id", d.goal.id).eq("user_id", id));
      else await must(db.from("marathon_goals").insert({ user_id: id, ...row }));
    }
  }
}

export const HEALTH_METRICS: MetricType[] = ["resting_hr", "max_hr", "hrv", "vo2max", "lactate_threshold_hr", "lactate_threshold_pace", "sleep_duration", "sleep_quality", "training_fatigue"];
/** Plan warnings that quote a health answer. The wording comes from generate.ts. */
const HEALTH_WARNING = /^(You reported|Because you are managing)/;
/** Withdrawing health consent deletes the data it covered. */
export async function eraseHealthData({ db, user }: Ctx) {
  await must(db.from("runner_metrics").delete().eq("user_id", user.id).in("metric_type", HEALTH_METRICS));
  await must(db.from("daily_checkins").delete().eq("user_id", user.id));
  await must(db.from("workout_results").update({ average_heart_rate: null, pain_reported: "none" }).eq("user_id", user.id));
  await must(db.from("running_history").update({ average_heart_rate: null }).eq("user_id", user.id));
  await must(db.from("runner_background").update({ has_injury_history: null, current_limitation: null }).eq("user_id", user.id));
  // Suggestions and plan notes repeat health answers in words, such as a pain report, so they go too.
  await must(admin().from("plan_adjustments").delete().eq("user_id", user.id).eq("source", "engine"));
  for (const p of await must(admin().from("training_plans").select("id, assessment").eq("user_id", user.id))) {
    const a = p.assessment as { warnings?: string[] } & Record<string, Json>, warnings = a.warnings?.filter((w) => !HEALTH_WARNING.test(w));
    if (warnings && warnings.length !== a.warnings!.length) await must(admin().from("training_plans").update({ assessment: { ...a, warnings } }).eq("id", p.id));
  }
}

/** Which missing answers would improve the plan, most useful first. */
export function missingData(d: RunnerData) {
  const out: { label: string; why: string; step: StepName }[] = [];
  const year = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10);
  if (!d.races.some((r) => r.race_date >= year)) out.push({ label: "A race result from the last 12 months", why: "Unlocks pace targets and a marathon estimate. Until then, sessions use effort.", step: "background" });
  if (!d.latest.weekly_distance) out.push({ label: "Your weekly distance", why: "Lets the plan start where you are, not at a cautious default.", step: "background" });
  if (!d.latest.longest_run) out.push({ label: "Your longest recent run", why: "Sets the right first long run.", step: "background" });
  if (d.goal && !d.goal.race_place_id) out.push({ label: "The town or city of your race", why: "Lets the plan prepare you for its weather, altitude and time zone.", step: "goal" });
  if (d.healthConsent && (d.latest.max_hr?.measurement_type !== "measured" || !d.latest.resting_hr) && d.latest.lactate_threshold_hr?.measurement_type !== "measured") out.push({ label: "Measured heart-rate data", why: "Adds heart-rate ranges to your sessions.", step: "metrics" });
  if (d.healthConsent && !d.latest.sleep_duration) out.push({ label: "Typical sleep", why: "Helps pitch your recovery weeks.", step: "recovery" });
  return out;
}
