"use client";
import { FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { importActivity } from "@/actions/integrations";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";

export function ImportRun() {
  const input = useRef<HTMLInputElement>(null), router = useRouter();
  const { run, pending } = useAction(importActivity, { onSuccess: () => router.refresh() });
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border p-4">
      <div className="min-w-0 flex-1 basis-64"><h2 className="font-semibold">Import a run from a file</h2><p className="mt-1 text-[15px] text-soft">Most watches and apps can export a run as TCX or GPX. We read distance, time and heart rate, and do not store your route.</p></div>
      <input ref={input} type="file" accept=".gpx,.tcx,application/gpx+xml,application/xml,text/xml" className="sr-only" tabIndex={-1} aria-label="Activity file" onChange={(e) => { const f = e.target.files?.[0]; if (f) { const d = new FormData(); d.set("file", f); run(d); } e.target.value = ""; }} />
      <Button variant="secondary" size="sm" loading={pending} onClick={() => input.current?.click()}><FileUp aria-hidden />Choose file</Button>
    </div>
  );
}
