"use client";
import { CalendarSync, CircleCheck, Pause, Play, SlidersHorizontal, Square, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { clearResult } from "@/actions/training";
import { Button } from "@/components/ui/button";
import { Confirm, Dialog } from "@/components/ui/overlay";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/cn";
import { formatClock, type Units } from "@/lib/units";
import { AdjustDialog, MoveDialog } from "./change-dialogs";
import { LogForm, type LogDefaults } from "./log-form";

export interface WorkoutActionProps { id: string; units: Units; health: boolean; isRun: boolean; isEasy: boolean; isRace: boolean; when: "past" | "today" | "future"; logged: boolean; editable: boolean; defaults: LogDefaults; synced: string | null; parts: { label: string; text: string }[] }
type Session = { startedAt: number | null; banked: number };
const seconds = (s: Session) => Math.floor(s.banked + (s.startedAt ? (Date.now() - s.startedAt) / 1000 : 0));

export function WorkoutActions(p: WorkoutActionProps) {
  const router = useRouter(), key = `miq-session-${p.id}`;
  const [open, setOpen] = useState<"log" | "move" | "adjust" | null>(null), [session, setSession] = useState<Session | null>(null), [, tick] = useState(0), [prefill, setPrefill] = useState<string | null>(null);
  const clear = useAction(clearResult, { onSuccess: () => router.refresh() });
  // Kept on this device so locking the phone or reloading does not lose the clock.
  useEffect(() => { try { const s = localStorage.getItem(key); if (s) setSession(JSON.parse(s)); } catch { /* storage unavailable: the timer still works for this visit */ } }, [key]);
  useEffect(() => { if (!session?.startedAt) return; const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t); }, [session?.startedAt]);
  const save = (s: Session | null) => { setSession(s); try { if (s) localStorage.setItem(key, JSON.stringify(s)); else localStorage.removeItem(key); } catch { /* as above */ } };
  const finish = () => { setPrefill(formatClock(Math.max(60, seconds(session!)))); save({ banked: seconds(session!), startedAt: null }); setOpen("log"); };

  return (
    <>
      {session && !p.logged ? (
        <section aria-label="Session in progress" className="field-brand p-5 sm:p-8">
          <p className="font-semibold">{session.startedAt ? "In progress" : "Paused"}</p>
          <p className="figure num mt-3 text-[clamp(104px,20vw,208px)]" role="timer">{formatClock(seconds(session))}</p>
          <ol className="mt-5 space-y-2 text-[15px]">{p.parts.map((x) => <li key={x.label}><span className="font-semibold">{x.label}.</span> <span className="text-soft">{x.text}</span></li>)}</ol>
          <div className="mt-6 flex flex-wrap gap-2">
            {session.startedAt ? <Button variant="secondary" onClick={() => save({ banked: seconds(session), startedAt: null })}><Pause aria-hidden />Pause</Button> : <Button variant="secondary" onClick={() => save({ ...session, startedAt: Date.now() })}><Play aria-hidden />Resume</Button>}
            <Button onClick={finish}><Square aria-hidden />Finish and log</Button>
            <Confirm trigger={<Button variant="ghost">Discard</Button>} title="Discard this session?" description="The timer is cleared and nothing is logged." confirmLabel="Discard" danger onConfirm={() => save(null)} />
          </div>
          <p className="mt-4 text-sm text-soft">This is a stopwatch on this device. It does not track distance.</p>
        </section>
      ) : (
        <div className={cn("flex flex-wrap items-center gap-2 print:hidden")}>
          {p.when === "today" && !p.logged && <Button size="lg" className="max-sm:w-full" onClick={() => save({ startedAt: Date.now(), banked: 0 })}><Play aria-hidden />Start workout</Button>}
          {p.when !== "future" && <Button variant={p.when === "past" && !p.logged ? "primary" : "secondary"} onClick={() => setOpen("log")}><CircleCheck aria-hidden />{p.logged ? "Edit result" : p.when === "today" ? "Mark complete" : "Log result"}</Button>}
          {p.editable && !p.isRace && <Button variant="secondary" onClick={() => setOpen("move")}><CalendarSync aria-hidden />Reschedule</Button>}
          {p.editable && !p.isRace && p.when !== "past" && <Button variant="secondary" onClick={() => setOpen("adjust")}><SlidersHorizontal aria-hidden />Adjust</Button>}
          {p.logged && <Confirm trigger={<Button variant="ghost" loading={clear.pending}><Trash2 aria-hidden />Remove result</Button>} title="Remove this result?" description="The session goes back to not logged. This cannot be undone." confirmLabel="Remove" danger onConfirm={() => clear.run(p.id)} />}
        </div>
      )}
      {p.synced && <p className="text-[15px] text-soft">We have your run for this day ({p.synced}). Log it here and add how it felt, so your plan can learn from it.</p>}
      <Dialog open={open === "log"} onOpenChange={(o) => setOpen(o ? "log" : null)} title={p.logged ? "Edit result" : "Log this session"} description={p.logged ? undefined : p.synced ? `Filled in from your run (${p.synced}). Check it, then add how it felt.` : "We filled in the target distance. Change it to what you actually did."}>
        <LogForm key={prefill ?? "log"} workoutId={p.id} isRun={p.isRun} units={p.units} health={p.health} defaults={prefill && !p.synced ? { ...p.defaults, duration: prefill } : p.defaults} onDone={() => { setOpen(null); save(null); }} />
      </Dialog>
      <MoveDialog workoutId={p.id} open={open === "move"} onOpenChange={(o) => setOpen(o ? "move" : null)} />
      <AdjustDialog workoutId={p.id} open={open === "adjust"} onOpenChange={(o) => setOpen(o ? "adjust" : null)} isRun={p.isRun} isEasy={p.isEasy} />
    </>
  );
}
