"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/overlay";
import { Card } from "@/components/ui/surface";
import type { StepInput, StepName } from "@/lib/validation/profile";
import type { Units } from "@/lib/units";
import { StepForm } from "./steps";
import { SummaryList, type Line } from "./summary";

/** Shows saved answers, with the same form as onboarding for changing them. */
export function ProfileSection({ step, title, intro, defaults, lines, units, today, healthConsent, open: startOpen }: { step: StepName; title: string; intro: string; defaults: StepInput<StepName>; lines: Line[]; units: Units; today: string; healthConsent: boolean; open?: boolean }) {
  const router = useRouter(), [open, setOpen] = useState(Boolean(startOpen));
  return (
    <Card aria-label={title}>
      <div className="mb-5 flex items-start justify-between gap-4"><h2 className="text-lg font-semibold">{title}</h2>
        <Dialog open={open} onOpenChange={setOpen} trigger={<Button variant="secondary" size="sm" aria-label={`Edit ${title.toLowerCase()}`}>Edit</Button>} title={title} description={intro}>
          <StepForm step={step} defaults={defaults} units={units} today={today} healthConsent={healthConsent} submitLabel="Save changes" onSaved={(r) => { setOpen(false); if (r?.needsReview) toast.success("Saved. We suggest updating your plan."); router.refresh(); }} />
        </Dialog></div>
      {lines.length ? <SummaryList lines={lines} /> : <p className="text-[15px] text-soft">{healthConsent ? "Nothing added yet." : "Health information is switched off, so nothing is stored here."}</p>}
    </Card>
  );
}
