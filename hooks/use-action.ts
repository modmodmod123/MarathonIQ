"use client";
import { useCallback, useState, useTransition } from "react";
import { toast } from "sonner";
import { GENERIC, type ActionResult } from "@/lib/action";

/** Runs a server action with pending state, and shows its message as a toast. A dropped connection is reported, not swallowed. */
export function useAction<A extends unknown[], T>(action: (...args: A) => Promise<ActionResult<T>>, opts: { quiet?: boolean; onSuccess?: (data: T | undefined) => void } = {}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult<T> | null>(null);
  const run = useCallback((...args: A) => start(async () => {
    let r: ActionResult<T>;
    try { r = await action(...args); } catch (e) {
      if ((e as { digest?: string })?.digest?.startsWith("NEXT_")) throw e; // redirects travel as errors
      r = { ok: false, message: navigator.onLine ? GENERIC : "You appear to be offline. Reconnect and try again." };
    }
    setResult(r);
    if (r?.message && !opts.quiet) (r.ok ? toast.success : toast.error)(r.message);
    if (r?.ok) opts.onSuccess?.(r.data);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [action]);
  return { run, pending, result };
}
