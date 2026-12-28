"use client";
import { CalendarSync, CircleCheck, Ellipsis, Eye, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/overlay";
import type { Units } from "@/lib/units";
import { AdjustDialog, MoveDialog } from "./change-dialogs";
import { LogForm } from "./log-form";

export function CalendarMenu(p: { id: string; name: string; units: Units; health: boolean; isRun: boolean; isEasy: boolean; canLog: boolean; canEdit: boolean; canAdjust: boolean; distance: string }) {
  const [open, setOpen] = useState<"log" | "move" | "adjust" | null>(null), set = (k: typeof open) => (o: boolean) => setOpen(o ? k : null);
  return (
    <>
      <Menu>
        <MenuTrigger asChild><Button variant="ghost" size="icon" aria-label={`Actions for ${p.name}`}><Ellipsis /></Button></MenuTrigger>
        <MenuContent>
          <MenuItem asChild><Link href={`/app/workout/${p.id}`}><Eye aria-hidden />Open session</Link></MenuItem>
          {p.canLog && <MenuItem onSelect={() => setOpen("log")}><CircleCheck aria-hidden />Mark complete</MenuItem>}
          {p.canEdit && <MenuItem onSelect={() => setOpen("move")}><CalendarSync aria-hidden />Reschedule</MenuItem>}
          {p.canAdjust && <MenuItem onSelect={() => setOpen("adjust")}><SlidersHorizontal aria-hidden />Adjust</MenuItem>}
        </MenuContent>
      </Menu>
      <Dialog open={open === "log"} onOpenChange={set("log")} title="Log this session" description="We filled in the target distance. Change it to what you actually did.">
        <LogForm workoutId={p.id} isRun={p.isRun} units={p.units} health={p.health} onDone={() => setOpen(null)} defaults={{ completion_status: "completed", distance: p.distance, duration: "", heart_rate: "", perceived_effort: null, pain_reported: "none", notes: "" }} />
      </Dialog>
      <MoveDialog workoutId={p.id} open={open === "move"} onOpenChange={set("move")} />
      <AdjustDialog workoutId={p.id} open={open === "adjust"} onOpenChange={set("adjust")} isRun={p.isRun} isEasy={p.isEasy} />
    </>
  );
}
