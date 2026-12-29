"use client";
import { Download } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { setPassword } from "@/actions/auth";
import { deleteAccount, saveNotificationPrefs, saveUnits, setConsent } from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { Checkbox, Choices, Field, FormMessage, Input, Select } from "@/components/ui/form";
import { Confirm, Dialog, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlay";
import { Card } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { formatDate } from "@/lib/format";
import { toast } from "sonner";
const INTEGRATION_MESSAGE: Record<string, [boolean, string]> = { connected: [true, "Connected, and your data has been imported."], failed: [false, "The connection did not work, so nothing was linked. Please try again."], cancelled: [false, "Connection cancelled."] };

export function SettingsTabs({ start, tabs, integration }: { start: string; tabs: { id: string; label: string; content: React.ReactNode }[]; integration: string | null }) {
  const [tab, setTab] = useState(start);
  useEffect(() => { const m = integration && INTEGRATION_MESSAGE[integration]; if (m) (m[0] ? toast.success : toast.error)(m[1]); }, [integration]);
  return <Tabs value={tab} onValueChange={(t) => { setTab(t); window.history.replaceState(null, "", `/app/settings?tab=${t}`); }}><TabsList aria-label="Settings">{tabs.map((t) => <TabsTrigger key={t.id} value={t.id}>{t.label}</TabsTrigger>)}</TabsList>{tabs.map((t) => <TabsContent key={t.id} value={t.id} className="space-y-12">{t.content}</TabsContent>)}</Tabs>;
}
export function UnitsForm({ units, timezone, zones }: { units: "metric" | "imperial"; timezone: string; zones: string[] }) {
  const router = useRouter(), [u, setU] = useState<string>(units), [z, setZ] = useState(timezone), save = useAction(saveUnits, { onSuccess: () => router.refresh() });
  return (
    <Card><h2 className="mb-5 title text-xl">Units and time zone</h2><form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.run({ preferred_units: u, timezone: z }); }}>
      <Choices legend="Units" name="units" value={u} onChange={setU} options={[{ value: "metric", label: "Kilometres" }, { value: "imperial", label: "Miles" }]} />
      <Field label="Time zone" hint="Decides when your training day starts.">{(a) => <Select {...a} value={z} onChange={(e) => setZ(e.target.value)}>{[...new Set([timezone, ...zones])].map((x) => <option key={x} value={x}>{x.replaceAll("_", " ")}</option>)}</Select>}</Field>
      <Button type="submit" loading={save.pending}>Save units and time zone</Button></form></Card>
  );
}
const PREFS = [["upcoming_workout", "Today's session"], ["checkin_reminder", "Daily check-in reminder"], ["missed_workout", "Sessions not logged"], ["weekly_summary", "Weekly summary"], ["recommendation", "Suggestions for your plan"], ["race_countdown", "Race countdown"]] as const;
type Prefs = Record<(typeof PREFS)[number][0], boolean>;
export function NotificationForm({ prefs }: { prefs: Prefs }) {
  const router = useRouter(), [v, setV] = useState(prefs), save = useAction(saveNotificationPrefs, { onSuccess: () => router.refresh() });
  return <Card><h2 className="title text-xl">Notifications</h2><p className="mt-1 mb-4 text-[15px] text-soft">These appear inside Marathon IQ. Safety advice and billing problems are always shown.</p><form onSubmit={(e) => { e.preventDefault(); save.run(v); }}>{PREFS.map(([k, label]) => <Checkbox key={k} label={label} checked={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.checked })} />)}<Button type="submit" className="mt-5" loading={save.pending}>Save notification settings</Button></form></Card>;
}
export function ConsentRow({ type, title, children, granted, since }: { type: "marketing" | "ai_coach" | "health_data"; title: string; children: React.ReactNode; granted: boolean; since: string | null }) {
  const router = useRouter(), act = useAction(setConsent, { onSuccess: () => router.refresh() });
  const off = <Button variant="secondary" size="sm" loading={act.pending} aria-label={`Turn off: ${title}`} {...(type !== "marketing" ? {} : { onClick: () => act.run(type, false) })}>Turn off</Button>;
  return (
    <li className="flex flex-wrap items-start justify-between gap-4 py-5 first:pt-0 last:pb-0"><div className="min-w-0 flex-1 basis-72"><h3 className="font-medium">{title}</h3><p className="mt-1 text-[15px] text-soft">{children}</p><p className="mt-1.5 text-sm text-soft">{granted ? "On" : "Off"}{since && `, since ${formatDate(since, "medium")}`}</p></div>
      {!granted ? <Button size="sm" loading={act.pending} aria-label={`Turn on: ${title}`} onClick={() => act.run(type, true)}>Turn on</Button> : type === "marketing" ? off : <Confirm trigger={off} {...(type === "health_data" ? { title: "Turn off and delete health data?", description: "This deletes your heart-rate, fitness test, sleep, check-in, pain and injury information now. It cannot be undone. Your plan and logged distances stay." } : { title: "Turn off the coach and delete conversations?", description: "Nothing more is sent to Anthropic, and your saved conversations are deleted. This cannot be undone." })} confirmLabel="Turn off and delete" danger onConfirm={() => act.run(type, false)} />}</li>
  );
}
export function PasswordForm() {
  const [v, setV] = useState({ password: "", confirm: "" }), save = useAction(setPassword, { onSuccess: () => setV({ password: "", confirm: "" }) }), err = save.result && !save.result.ok ? save.result.fields : undefined;
  return <Card><h2 className="mb-5 title text-xl">Password</h2><form noValidate className="max-w-sm space-y-5" onSubmit={(e) => { e.preventDefault(); save.run(v); }}>
    <Field label="New password" hint="At least 10 characters, with letters and numbers." error={err?.password}>{(a) => <Input {...a} type="password" autoComplete="new-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />}</Field>
    <Field label="Repeat new password" error={err?.confirm}>{(a) => <Input {...a} type="password" autoComplete="new-password" value={v.confirm} onChange={(e) => setV({ ...v, confirm: e.target.value })} />}</Field>
    {save.result && !save.result.ok && !err && <FormMessage result={save.result} />}<Button type="submit" loading={save.pending}>Change password</Button></form></Card>;
}
export function ExportCard() {
  return <Card><h2 className="title text-xl">Export your data</h2><p className="mt-1 mb-4 max-w-prose text-[15px] text-soft">Download everything we hold about you as a JSON file: profile, measurements, plans, results, check-ins, coach conversations and consents.</p><Button variant="secondary" asChild><a href="/api/export" download><Download aria-hidden />Download my data</a></Button></Card>;
}
export function DeleteAccount({ paid, guest }: { paid: boolean; guest: boolean }) {
  const [v, setV] = useState({ password: "", confirm: "" }), del = useAction(deleteAccount, { quiet: true }), err = del.result && !del.result.ok ? del.result.fields : undefined;
  return <Card className="border-error/40"><h2 className="title text-xl">{guest ? "Delete your guest plan" : "Delete your account"}</h2><p className="mt-1 mb-4 max-w-prose text-[15px] text-soft">This removes your {guest ? "profile" : "account"}, plan, history and health data for good.{paid && " Your subscription is cancelled at once."} You may want to export your data first.</p>
    <Dialog trigger={<Button variant="danger">{guest ? "Delete guest plan" : "Delete account"}</Button>} title={guest ? "Delete your guest plan?" : "Delete your account?"} description="This cannot be undone."><form noValidate className="space-y-5" onSubmit={(e) => { e.preventDefault(); del.run(v); }}>
      {!guest && <Field label="Your password" error={err?.password}>{(a) => <Input {...a} type="password" autoComplete="current-password" value={v.password} onChange={(e) => setV({ ...v, password: e.target.value })} />}</Field>}
      <Field label="Type DELETE to confirm" error={err?.confirm}>{(a) => <Input {...a} autoComplete="off" value={v.confirm} onChange={(e) => setV({ ...v, confirm: e.target.value })} />}</Field>
      {del.result && !del.result.ok && <FormMessage result={del.result} />}<Button type="submit" variant="danger" loading={del.pending}>{guest ? "Delete my plan for good" : "Delete my account for good"}</Button></form></Dialog></Card>;
}
