import type { ReactNode } from "react";
import { Figure } from "@/components/ui/surface";
import { cn } from "@/lib/cn";

/** The next thing to do. The only purple field on a page, so it is the first thing anyone sees. */
export function SessionPanel({ when, title, distance, time, target, action, as: Title = "h2", className }: { when: string; title: string; distance: string | null; time: string | null; target?: ReactNode; action?: ReactNode; as?: "h2" | "h3"; className?: string }) {
  return (
    <div className={cn("field-brand flex flex-col justify-between gap-10 p-5 sm:p-8", className)}>
      <div><p className="font-semibold">{when}</p><Title className="display mt-2 max-w-2xl text-3xl sm:text-5xl">{title}</Title></div>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-7">
        <div><p className="flex flex-wrap items-end gap-x-8 gap-y-3">{distance && <Figure text={distance} className="text-[clamp(104px,15vw,208px)]" />}{" "}{time && <Figure text={time} className={distance ? "text-5xl sm:text-7xl" : "text-[clamp(88px,12vw,168px)]"} />}</p>{target}</div>
        {action}
      </div>
    </div>
  );
}
