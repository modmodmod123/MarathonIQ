import { MessageSquareText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import { Chat, CoachConsent, type Message } from "@/components/coach/chat";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/surface";
import { SourceCredit } from "@/components/app/source-credit";
import { requireOnboarded } from "@/lib/auth";
import { coachUsage } from "@/lib/coach/service";
import { env } from "@/lib/env";
import { flag } from "@/lib/flags";
import { describeAdjustment } from "@/lib/services/adjustments";
import { must } from "@/lib/services/profile";
import { loadWorkouts } from "@/lib/services/training";
import { addDays } from "@/lib/training/dates";

export const metadata: Metadata = { title: "Coach" };
export default async function Page({ searchParams }: PageProps<"/app/coach">) {
  const runner = await requireOnboarded(), { db, user, limits, today } = runner, q = await searchParams;
  const header = <PageHeader title="Coach" description="An AI that answers from your own plan and training." />;
  if (!limits.coach_messages_per_month) return <>{header}<EmptyState icon={MessageSquareText} title="The AI coach is part of Premium" action={<Button asChild><Link href="/app/subscription">See plans</Link></Button>}>Ask why a session is there, how to handle a busy week, or how to pace your long run. The coach sees your plan and logged training, and can suggest changes for you to approve.</EmptyState></>;
  if (!env.coachEnabled || !(await flag("coach"))) return <>{header}<EmptyState icon={MessageSquareText} title="The coach is not available at the moment" action={<Button variant="secondary" asChild><Link href="/app/academy">Browse the Academy</Link></Button>}>Your plan, check-ins and suggestions keep working without it. For training questions, the Academy covers pacing, fuelling, recovery and more.</EmptyState></>;
  const consent = await must(db.from("user_consents").select("granted").eq("user_id", user.id).eq("consent_type", "ai_coach").maybeSingle());
  if (!consent?.granted) return <>{header}<CoachConsent /></>;
  const c = z.uuid().safeParse(q.c), [conversations, used] = await Promise.all([must(db.from("coach_conversations").select("id, title, updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(20)), coachUsage(user.id, today)]);
  const current = c.success ? conversations.find((x) => x.id === c.data) ?? null : null;
  let initial: Message[] = [];
  if (current) {
    const [rows, workouts] = await Promise.all([must(db.from("coach_messages").select("id, role, content, suggested_page, plan_adjustments(*)").eq("conversation_id", current.id).order("created_at").limit(200)), loadWorkouts(runner, addDays(today, -21), addDays(today, 42))]);
    initial = rows.map((m) => { const a = m.plan_adjustments; return { id: m.id, role: m.role as "user", content: m.content, page: m.suggested_page as Message["page"], adjustment: a?.status === "pending" ? describeAdjustment(a, workouts) : null, outcome: a && a.status !== "pending" ? `${a.title}: ${a.status === "applied" ? "applied to your plan" : a.status === "dismissed" ? "you kept your plan as it was" : "no longer relevant"}.` : null }; });
  }
  return <>{header}<SourceCredit className="-mt-6 mb-8" /><Chat initial={initial} conversationId={current?.id ?? null} conversations={conversations} draft={typeof q.ask === "string" ? q.ask.slice(0, 500) : ""} left={Math.max(0, limits.coach_messages_per_month - used)} /></>;
}
