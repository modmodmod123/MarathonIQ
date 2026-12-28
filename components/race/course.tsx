"use client";
import { Mountain } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { saveCourse } from "@/actions/race";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { CourseError, heightAtKm, parseCourse, type CourseProfile } from "@/lib/training/course";
import { formatDistance, formatHeight, KM_PER_MILE, type Units } from "@/lib/units";

/** Height along the course, one bar for each kilometre or mile. The split table below holds the same information as text. */
function Profile({ course, units }: { course: CourseProfile; units: Units }) {
  const step = units === "metric" ? 1 : KM_PER_MILE, count = Math.floor(42.195 / step) + 1, [on, setOn] = useState<number | null>(null);
  const bars = Array.from({ length: count }, (_, n) => ({ km: n * step, m: heightAtKm(course, n * step) })), low = Math.min(...bars.map((b) => b.m)), high = Math.max(...bars.map((b) => b.m));
  // At least 60 m tall, so that a flat course looks flat.
  const span = Math.max(60, high - low), at = on == null ? null : bars[on];
  return (
    <figure className="mt-6">
      <div className="flex justify-between text-sm text-soft"><span>Highest {formatHeight(high, units)}</span><span aria-hidden>{at ? `${at.km ? formatDistance(at.km, units, 0) : "Start"}: ${formatHeight(at.m, units)}` : ""}</span></div>
      <div role="img" aria-label={`Course profile. Starts at ${formatHeight(bars[0].m, units)}, ranges from ${formatHeight(low, units)} to ${formatHeight(high, units)}, and climbs ${formatHeight(course.up, units)} in total.`} className="mt-2 flex h-32 items-end gap-px sm:gap-0.5" onPointerLeave={() => setOn(null)}>
        {bars.map((b, n) => <span key={n} className="flex h-full min-w-0 flex-1 items-end" onPointerEnter={() => setOn(n)} onPointerDown={() => setOn(n)}><span className={`block w-full ${n === on ? "bg-lime" : "bg-ink/70"}`} style={{ height: `${8 + ((b.m - low) / span) * 92}%` }} /></span>)}
      </div>
      <div className="mt-1.5 flex justify-between text-sm text-soft" aria-hidden><span>Start</span><span>Halfway</span><span>Finish</span></div>
    </figure>
  );
}
export function CourseCard({ course, units }: { course: CourseProfile | null; units: Units }) {
  const router = useRouter(), input = useRef<HTMLInputElement>(null), [problem, setProblem] = useState<string | null>(null), save = useAction(saveCourse, { onSuccess: () => router.refresh() });
  const read = async (file: File | undefined) => {
    if (!file) return;
    setProblem(null);
    if (file.size > 30_000_000) { setProblem("This file is too large. A course file is usually under 5 MB."); return; }
    try { save.run(parseCourse(await file.text())); } catch (e) { setProblem(e instanceof CourseError ? e.message : "We could not read that file."); }
  };
  return (
    <Card aria-label="Course file">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl"><h2 className="title text-xl">Course profile</h2><p className="mt-1 text-[15px] text-soft">{course ? `About ${formatHeight(course.up, units)} up and ${formatHeight(course.down, units)} down. Your splits follow it.` : "Add the GPX file of the course and your splits will follow its hills. Many races publish one. It is read on your device, and we save only the heights, not the route."}</p></div>
        <div className="flex flex-wrap gap-2">
          <input ref={input} type="file" accept=".gpx,application/gpx+xml" className="sr-only" tabIndex={-1} aria-label="Course file" onChange={(e) => { void read(e.target.files?.[0]); e.target.value = ""; }} />
          <Button variant="secondary" loading={save.pending} onClick={() => input.current?.click()}><Mountain />{course ? "Replace course" : "Add course file"}</Button>
          {course && <Button variant="ghost" disabled={save.pending} onClick={() => save.run(null)}>Remove</Button>}
        </div>
      </div>
      {problem && <p role="alert" className="mt-3 text-[15px] text-error">{problem}</p>}
      {course && <Profile course={course} units={units} />}
    </Card>
  );
}
