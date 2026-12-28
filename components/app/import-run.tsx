"use client";
import { FileUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { importRuns } from "@/actions/integrations";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/ui/form";
import { plural } from "@/lib/format";
import { IMPORT_BATCH } from "@/lib/integrations/activity-file";
import { readFiles } from "@/lib/integrations/read-files";

const GUIDES = [
  ["Garmin, one run", "On a computer, open the run in Garmin Connect, choose the gear icon, then Export File. Choose the ZIP here as it is."],
  ["Garmin, everything", "On a computer, go to garmin.com/account/datamanagement, choose Export Your Data, then Request Data Export. Garmin emails you a link to a ZIP file, often within two days. Choose that ZIP here."],
  ["COROS", "In COROS Training Hub on a computer, open Activity List and choose Export Data, then FIT."],
  ["Polar", "In Polar Flow on a computer, open the session from your Diary and choose Export, then FIT or TCX."],
  ["Other watches", "Look for an export or share option for a single activity. FIT, TCX and GPX files all work."],
];
/** Older runs do not affect a plan, and a full account export can go back ten years. */
const YEARS = 2;

export function ImportRun() {
  const input = useRef<HTMLInputElement>(null), router = useRouter(), [status, setStatus] = useState<string | null>(null), [result, setResult] = useState<{ ok: boolean; message: string } | null>(null), [problems, setProblems] = useState<string[]>([]);
  async function choose(files: File[]) {
    setResult(null); setProblems([]); setStatus("Reading your files");
    let added = 0, known = 0;
    try {
      const read = await readFiles(files, (n) => { if (n % 25 === 0) setStatus(`Reading your files, ${n} so far`); });
      const from = new Date(Date.now() - YEARS * 365 * 864e5).toISOString(), runs = read.runs.filter((r) => r.startedAt >= from), old = read.runs.length - runs.length;
      setProblems(read.problems.slice(0, 10));
      for (let n = 0; n < runs.length; n += IMPORT_BATCH) {
        setStatus(`Saving ${plural(runs.length, "run")}`);
        const r = await importRuns(runs.slice(n, n + IMPORT_BATCH));
        if (!r.ok) { setResult({ ok: false, message: added ? `${r.message} ${plural(added, "run")} already saved.` : r.message }); return; }
        added += r.data!.added; known += r.data!.known;
      }
      const notes = [known ? `${plural(known, "run")} already in your history.` : "", old ? `${plural(old, "run")} older than ${YEARS} years left out.` : ""].filter(Boolean).join(" ");
      setResult(added ? { ok: true, message: `Imported ${plural(added, "run")}. ${notes}` } : { ok: known > 0, message: notes ? `Nothing new to import. ${notes}` : "We found no runs in what you chose." });
    } catch { setResult({ ok: false, message: navigator.onLine ? "Something went wrong while importing. Please try again. Runs that were saved are not added twice." : "You appear to be offline. Reconnect and try again." }); }
    finally { setStatus(null); if (added) router.refresh(); }
  }
  const take = (el: HTMLInputElement) => { const f = [...(el.files ?? [])]; el.value = ""; if (f.length) void choose(f); };
  // On a slow connection, files can be chosen before this page's code is ready to hear about it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (input.current?.files?.length) take(input.current); }, []);
  return (
    <div className="rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1 basis-64"><h2 className="font-semibold">Import runs from files</h2><p className="mt-1 text-[15px] text-soft">Works with Garmin and almost any other watch. Choose one or more FIT, TCX or GPX files, or a whole ZIP export. Your files stay on this device. We only receive the date, distance, time and heart rate of each run, never your route.</p></div>
        <input ref={input} type="file" multiple accept=".fit,.gpx,.tcx,.gz,.zip,application/zip,application/gpx+xml,application/xml,text/xml" className="sr-only" tabIndex={-1} aria-label="Activity files" onChange={(e) => take(e.target)} />
        <Button variant="secondary" size="sm" loading={status != null} onClick={() => input.current?.click()}><FileUp aria-hidden />Choose files</Button>
      </div>
      <p role="status" className="text-[15px] text-soft">{status && <span className="mt-3 block">{status}</span>}</p>
      {result && <div className="mt-3"><FormMessage result={result} /></div>}
      {problems.length > 0 && <ul className="mt-3 space-y-1 text-sm break-words text-soft">{problems.map((p) => <li key={p}>{p}</li>)}</ul>}
      <details className="group mt-3 border-t pt-1"><summary className="flex min-h-11 items-center text-[15px] font-medium underline-offset-4 hover:underline">How to get files from your watch</summary><dl className="space-y-3 pb-2 text-[15px]">{GUIDES.map(([k, v]) => <div key={k}><dt className="font-medium">{k}</dt><dd className="text-soft">{v}</dd></div>)}</dl></details>
    </div>
  );
}
