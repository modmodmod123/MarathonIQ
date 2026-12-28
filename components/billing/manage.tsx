"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { openPortal } from "@/actions/billing";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";

export function ManageBilling({ label = "Manage billing" }: { label?: string }) { const portal = useAction(openPortal); return <Button variant="secondary" loading={portal.pending} onClick={() => portal.run()}>{label}</Button>; }
/** Coming back from checkout proves nothing. We wait for Stripe's signed confirmation before anything unlocks. */
export function CheckoutPending() {
  const router = useRouter(), [tries, setTries] = useState(0);
  useEffect(() => { if (tries >= 10) return; const t = setTimeout(() => { router.refresh(); setTries(tries + 1); }, 2000); return () => clearTimeout(t); }, [tries, router]);
  return tries < 10 ? <Notice role="status" title="Confirming your payment">This usually takes a few seconds. The page updates by itself.</Notice> : <Notice role="status" tone="warning" title="Still waiting for confirmation" action={<Button size="sm" variant="secondary" onClick={() => setTries(0)}>Check again</Button>}>Your bank or our payment provider is taking longer than usual. Your plan unlocks as soon as the payment is confirmed. There is no need to pay again.</Notice>;
}
