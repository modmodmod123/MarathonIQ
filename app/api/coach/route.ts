import { NextResponse, type NextRequest } from "next/server";
import { getUserId, requireRunner } from "@/lib/auth";
import { redFlag } from "@/lib/coach/safety";
import { questionSchema, type PageId } from "@/lib/coach/schema";
import { ask, buildContext, CoachError, coachUsage, logCoach, propose } from "@/lib/coach/service";
import { env } from "@/lib/env";
import { flag } from "@/lib/flags";
import { describeAdjustment } from "@/lib/services/adjustments";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { allowed, logError, track } from "@/lib/telemetry";

export const maxDuration = 120;
const no = (status: number, error: string) => NextResponse.json({ error }, { status });
const ERRORS = { unavailable: "The coach is not reachable right now. Your message was not counted. Please try again in a minute.", busy: "The coach is busy right now. Please try again in a minute.", refused: "I can't help with that one. Try asking about your training, or speak to a qualified professional if it is about your health.", invalid: "The coach's answer did not pass our checks, so we did not show it. Please try asking again." };

export async function POST(request: NextRequest) {
  // Cookies travel with cross-site requests in some browsers, so only our own pages may post here.
  if (request.headers.get("origin") !== new URL(env.siteUrl).origin) return no(403, "Request not allowed.");
  if (!(await getUserId())) return no(401, "Please log in again.");
  const runner = await requireRunner(), { db, user, limits, today } = runner;
  const p = questionSchema.safeParse(await request.json().catch(() => null));
  if (!p.success) return no(400, p.error.issues[0].message);
  if (!runner.profile.onboarding_completed) return no(403, "Finish setting up your plan first.");
  const { message } = p.data;
  let { conversationId } = p.data;
  try {
    const consent = await must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "ai_coach").maybeSingle());
    if (!consent?.granted) return no(403, "Turn the coach on first.");
    if (!(await allowed(`coach:${user.id}`, 20, 3600))) return no(429, "That is a lot of questions in one hour. Please take a short break and come back.");
    const urgent = redFlag(message);
    // Safety messages come first and are free, whatever plan the runner is on.
    if (!urgent) {
      if (!limits.coach_messages_per_month) return no(402, "The AI coach is part of Premium.");
      if (!env.coachEnabled || !(await flag("coach"))) return no(503, "The coach is switched off at the moment.");
      if ((await coachUsage(user.id, today)) >= limits.coach_messages_per_month) return no(402, "You have used all your coach messages for this month. They reset on the 1st.");
    }
    if (conversationId && !(await must(db.from("coach_conversations").select("id").eq("id", conversationId).eq("user_id", user.id).maybeSingle()))) return no(404, "We could not find that conversation.");
    const history = conversationId ? (await must(db.from("coach_messages").select("role, content").eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(12))).reverse() as { role: "user" | "assistant"; content: string }[] : [];

    let reply: string, adjustmentId: string | null = null, page: PageId | null = null;
    if (urgent) { reply = urgent; await logCoach(user.id, { outcome: "safety_reply" }); }
    else {
      const context = await buildContext(runner);
      let answer: Awaited<ReturnType<typeof ask>>;
      try { answer = await ask(context.text, history, message); } catch (e) {
        if (!(e instanceof CoachError)) throw e;
        await logCoach(user.id, { outcome: e.code });
        return no(e.code === "refused" ? 422 : 503, ERRORS[e.code]);
      }
      reply = answer.data.reply.slice(0, 11000);
      page = answer.data.page;
      if (answer.data.action && context.plan?.status === "active") {
        const r = await propose(runner, context.plan.id, answer.data.action, context.codes);
        adjustmentId = r.id;
        if (r.note) reply += `\n\n${r.note}`;
      }
      await logCoach(user.id, { outcome: "answered", proposed_action: answer.data.action ? `${answer.data.action.type}:${adjustmentId ? "proposed" : "rejected"}` : undefined, ...answer.usage });
      await track(user.id, "coach_used", { action: Boolean(adjustmentId) });
    }
    conversationId ??= (await must(db.from("coach_conversations").insert({ user_id: user.id, title: message.replace(/\s+/g, " ").slice(0, 80) }).select("id").single())).id;
    // Messages are written by the server only, so an answer can never be forged.
    const now = Date.now();
    await must(admin().from("coach_messages").insert([{ conversation_id: conversationId, user_id: user.id, role: "user", content: message, created_at: new Date(now).toISOString() }, { conversation_id: conversationId, user_id: user.id, role: "assistant", content: reply, adjustment_id: adjustmentId, suggested_page: page, created_at: new Date(now + 1).toISOString() }]));
    await must(admin().from("coach_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId).eq("user_id", user.id));
    const adjustment = adjustmentId ? await loadAdjustment(runner, adjustmentId) : null;
    return NextResponse.json({ conversationId, reply, adjustment, page });
  } catch (e) {
    await logError("coach", e);
    return no(500, "Something went wrong on our side. Please try again.");
  }
}
async function loadAdjustment(runner: Awaited<ReturnType<typeof requireRunner>>, id: string) {
  const row = await must(runner.db.from("plan_adjustments").select("*").eq("id", id).single());
  const ids = (row.changes as { workoutId: string }[]).map((c) => c.workoutId), w = await must(runner.db.from("workouts").select("*").in("id", ids));
  return describeAdjustment(row, w as never);
}
