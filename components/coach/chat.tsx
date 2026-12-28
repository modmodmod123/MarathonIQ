"use client";
import { ArrowUp, MessageSquarePlus, ShieldCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { deleteConversation, setConsent } from "@/actions/settings";
import { AdjustmentCard, type AdjustmentView } from "@/components/dashboard/adjustment";
import { Button } from "@/components/ui/button";
import { Confirm } from "@/components/ui/overlay";
import { Card } from "@/components/ui/surface";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/cn";
import { PAGES, type PageId } from "@/lib/coach/schema";
import { formatDate } from "@/lib/format";

export interface Message { id: string; role: "user" | "assistant"; content: string; adjustment?: AdjustmentView | null; outcome?: string | null; page?: PageId | null }
const IDEAS = ["Why do I have an easy run today?", "How should I pace my next long run?", "Review my last week.", "Is my marathon goal still realistic?", "I'm tired this week. What should I do?", "How should I prepare for race week?"];

export function CoachConsent() {
  const router = useRouter(), on = useAction(setConsent, { quiet: true, onSuccess: () => router.refresh() });
  return (
    <Card className="max-w-2xl"><ShieldCheck className="size-6 text-brand" aria-hidden /><h2 className="mt-3 title text-xl">Before you start</h2>
      <p className="mt-2 text-soft">The coach is an AI, not a person. To answer you, it sends your question and a summary of your training to Anthropic, the company that provides the AI.</p>
      <ul className="mt-4 list-disc space-y-1.5 pl-5 text-soft"><li>The summary covers your goal, schedule, logged sessions, race results and schedule notes, including data from connected devices. If you share health information, it also covers recent check-ins, pain reports and any limitation.</li><li>The summary never includes your name, email or date of birth. Please leave names and medical details out of your questions.</li><li>The coach cannot change your plan. It can suggest a change, and you decide.</li><li>It is not a doctor. It can be wrong, so use your judgement.</li><li>Anthropic does not train its AI on this. It normally deletes it within 30 days.</li></ul>
      <div className="mt-6 flex flex-wrap items-center gap-4"><Button loading={on.pending} onClick={() => on.run("ai_coach", true)}>I agree, turn on the coach</Button><p className="text-sm text-soft">Optional. You can turn it off in Settings, which deletes your conversations. <Link className="underline underline-offset-4" href="/privacy">Privacy policy</Link></p></div></Card>
  );
}
function Text({ children }: { children: string }) {
  const blocks = children.split(/\n{2,}/).map((b) => b.split("\n"));
  return <div className="space-y-3">{blocks.map((lines, n) => lines.every((l) => /^[-•] /.test(l)) ? <ul key={n} className="list-disc space-y-1 pl-5">{lines.map((l, i) => <li key={i}>{l.slice(2)}</li>)}</ul> : <p key={n} className="whitespace-pre-line">{lines.join("\n")}</p>)}</div>;
}
interface ChatProps { initial: Message[]; conversationId: string | null; conversations: { id: string; title: string; updated_at: string }[]; draft: string; left: number }
/** Opening another conversation starts afresh. When the open one is saved for the first time it stays as it is, so nothing being typed is lost. */
export function Chat(props: ChatProps) {
  const { conversationId } = props, [saved, setSaved] = useState<{ id: string; key: string; loaded: boolean } | null>(null), [fresh, setFresh] = useState(0);
  if (saved && !saved.loaded && conversationId === saved.id) setSaved({ ...saved, loaded: true });
  const same = saved && (conversationId === saved.id || (!conversationId && !saved.loaded));
  const key = same ? saved.key : conversationId ?? `new-${fresh}-${saved?.id ?? ""}`;
  return <Thread key={key} {...props} onSaved={(id) => setSaved({ id, key, loaded: false })} onNew={() => { setSaved(null); setFresh(fresh + 1); }} />;
}
function Thread({ initial, conversationId, conversations, draft, left, onSaved, onNew }: ChatProps & { onSaved: (id: string) => void; onNew: () => void }) {
  const router = useRouter(), [messages, setMessages] = useState(initial), [id, setId] = useState(conversationId), [text, setText] = useState(draft), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const end = useRef<HTMLDivElement>(null), box = useRef<HTMLTextAreaElement>(null), del = useAction(deleteConversation, { onSuccess: () => router.push("/app/coach") });
  useEffect(() => { if (messages.length > initial.length || busy) end.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [messages, busy, initial.length]);
  async function send(question: string) {
    const q = question.trim();
    if (!q || busy) return;
    setBusy(true); setError(null); setText("");
    setMessages((m) => [...m, { id: `u${m.length}`, role: "user", content: q }]);
    try {
      const res = await fetch("/api/coach", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ message: q, conversationId: id }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Something went wrong. Please try again.");
      setMessages((m) => [...m, { id: `a${m.length}`, role: "assistant", content: data.reply, adjustment: data.adjustment, page: data.page }]);
      setId(data.conversationId);
      if (data.conversationId !== id) { onSaved(data.conversationId); window.history.replaceState(null, "", `/app/coach?c=${data.conversationId}`); } // Survives a reload.
      router.refresh();
    } catch (e) {
      // Give the question back, so nothing typed is lost.
      setMessages((m) => m.slice(0, -1)); setText(q);
      setError(e instanceof TypeError ? "We could not reach the coach. Check your connection and try again." : (e as Error).message);
    } finally { setBusy(false); box.current?.focus(); }
  }
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_240px]">
      <section aria-label="Conversation" className="flex min-w-0 flex-col">
        <div className="flex-1 space-y-5" aria-live="polite" aria-busy={busy}>
          {!messages.length && <div><p className="text-soft">Ask about a session, your recovery, pacing, fuelling or fitting training around your week.</p><ul className="mt-4 grid gap-2 sm:grid-cols-2">{IDEAS.map((i) => <li key={i}><button type="button" onClick={() => send(i)} className="h-full w-full rounded-md bg-surface px-4 py-3 text-left text-[15px] transition-colors hover:bg-elevated">{i}</button></li>)}</ul></div>}
          {messages.map((m) => (
            <div key={m.id} className={cn("max-w-prose", m.role === "user" ? "ml-auto w-fit rounded-lg bg-elevated px-4 py-3" : "")}><p className="sr-only">{m.role === "user" ? "You" : "Coach"}</p>{m.role === "user" ? <p className="whitespace-pre-line">{m.content}</p> : <Text>{m.content}</Text>}
              {m.adjustment && <AdjustmentCard a={m.adjustment} className="mt-4" />}{m.page && <Button size="sm" variant="secondary" asChild className="mt-4"><Link href={PAGES[m.page].href}>{PAGES[m.page].label}</Link></Button>}{m.outcome && <p className="mt-3 text-sm text-soft">{m.outcome}</p>}</div>
          ))}
          {busy && <p className="animate-pulse text-soft" role="status">Looking at your training…</p>}
          <div ref={end} className="h-px scroll-mb-48" />
        </div>
        <form className="sticky bottom-16 mt-6 bg-bg pt-2 pb-3 lg:bottom-0" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          {error && <p role="alert" className="mb-2 rounded-md border border-error/40 bg-error/10 px-3.5 py-2.5 text-[15px]">{error}</p>}
          <div className="flex items-end gap-2 rounded-lg border border-muted bg-surface p-2 focus-within:border-brand">
            <label htmlFor="question" className="sr-only">Your question</label>
            <textarea ref={box} id="question" rows={1} maxLength={2000} value={text} placeholder="Ask your coach" onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(text); } }} className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none bg-transparent px-2 py-2.5 text-base placeholder:text-soft focus:outline-none" />
            <Button type="submit" size="icon" disabled={!text.trim() || busy} aria-label="Send question"><ArrowUp /></Button>
          </div>
          <p className="mt-2 text-sm text-soft">Answers come from an AI and can be wrong. Not medical advice. {left} {left === 1 ? "message" : "messages"} left this month.</p>
        </form>
      </section>
      <aside aria-label="Past conversations" className="space-y-3 max-lg:order-last">
        <Button variant="secondary" size="sm" asChild className="w-full"><Link href="/app/coach" onClick={onNew}><MessageSquarePlus aria-hidden />New conversation</Link></Button>
        {conversations.length > 0 && <ul className="space-y-0.5">{conversations.map((c) => <li key={c.id} className={cn("flex items-center rounded-md", c.id === id ? "bg-elevated" : "hover:bg-card")}><Link href={`/app/coach?c=${c.id}`} aria-current={c.id === id ? "page" : undefined} className="min-w-0 flex-1 px-3 py-2"><span className="block truncate text-[15px]">{c.title}</span><span className="text-sm text-soft">{formatDate(c.updated_at, "day")}</span></Link>
          <Confirm trigger={<Button variant="ghost" size="icon" aria-label={`Delete conversation: ${c.title}`}><Trash2 /></Button>} title="Delete this conversation?" description="The messages are removed for good." confirmLabel="Delete" danger onConfirm={() => del.run(c.id)} /></li>)}</ul>}
      </aside>
    </div>
  );
}
