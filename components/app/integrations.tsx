"use client";
import { useRouter } from "next/navigation";
import { disconnectProvider, syncProvider } from "@/actions/integrations";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/overlay";
import { Tag } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { relativeTime } from "@/lib/format";

export interface ProviderView { id: string; name: string; brings: string; state: "connected" | "expired" | "error" | "available" | "not_configured" | "unavailable"; push: boolean; reason: string | null; lastSync: string | null }
const STATE = { connected: ["success", "Connected"], expired: ["warning", "Reconnect needed"], error: ["error", "Sync failed"], available: ["neutral", "Not connected"], not_configured: ["neutral", "Not available yet"], unavailable: ["neutral", "Not available yet"] } as const;

export function IntegrationList({ providers, returnTo }: { providers: ProviderView[]; returnTo: string }) {
  const router = useRouter(), refresh = { onSuccess: () => router.refresh() };
  const sync = useAction(syncProvider, refresh), off = useAction(disconnectProvider, refresh);
  return (
    <ul className="divide-y rounded-lg border">
      {providers.map((p) => {
        const [tone, label] = STATE[p.state], linked = p.state === "connected" || p.state === "error" || p.state === "expired";
        return (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="min-w-0 flex-1 basis-64">
              <p className="flex flex-wrap items-center gap-2 font-semibold">{p.name}<Tag tone={tone}>{label}</Tag></p>
              <p className="mt-1 text-[15px] text-soft">{p.reason ?? p.brings}{linked && (p.lastSync ? <> {p.push ? "Last data received" : "Last successful sync"}: {relativeTime(p.lastSync).replace("Just", "just")}.</> : p.push && p.state === "connected" ? <> Nothing has arrived yet. Runs from before you connected are not sent, so import those from files.</> : null)}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              {(p.state === "available" || p.state === "expired") && <Button variant="secondary" size="sm" asChild><a href={`/api/integrations/${p.id}/connect?return=${encodeURIComponent(returnTo)}`}>{p.state === "expired" ? `Reconnect ${p.name}` : `Connect ${p.name}`}</a></Button>}
              {(p.state === "connected" || p.state === "error") && <Button variant="secondary" size="sm" loading={sync.pending} onClick={() => sync.run(p.id)}>{p.push ? "Check connection" : "Sync now"}<span className="sr-only"> {p.name}</span></Button>}
              {linked && <Confirm trigger={<Button variant="ghost" size="sm" loading={off.pending}>Disconnect<span className="sr-only"> {p.name}</span></Button>} title={`Disconnect ${p.name}?`} description="We will stop syncing and delete our access. Data already imported stays in your history until you remove it." confirmLabel="Disconnect" onConfirm={() => off.run(p.id)} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
