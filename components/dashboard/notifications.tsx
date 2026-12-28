"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { markNotificationsRead } from "@/actions/settings";
import { Button } from "@/components/ui/button";
import { useAction } from "@/hooks/use-action";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";

export function Notifications({ items }: { items: { id: string; title: string; message: string; href: string | null; read_at: string | null; created_at: string }[] }) {
  const router = useRouter(), read = useAction(markNotificationsRead, { onSuccess: () => router.refresh() });
  if (!items.length) return <p className="text-[15px] text-soft">Nothing new. We only send what is useful.</p>;
  return (
    <>
      <ul className="-mx-2 max-h-96 overflow-y-auto">
        {items.map((n) => {
          const body = <><span className="flex items-baseline justify-between gap-3"><span className={cn("text-[15px] font-medium", !n.read_at && "before:mr-2 before:inline-block before:size-2 before:rounded-full before:bg-brand before:align-middle")}>{n.title}{!n.read_at && <span className="sr-only"> (unread)</span>}</span><time dateTime={n.created_at} className="shrink-0 text-[13px] text-soft" suppressHydrationWarning>{relativeTime(n.created_at)}</time></span><span className="mt-0.5 block text-sm text-soft">{n.message}</span></>;
          return <li key={n.id}>{n.href ? <Link href={n.href} className="block rounded-md px-2 py-2.5 hover:bg-elevated">{body}</Link> : <div className="px-2 py-2.5">{body}</div>}</li>;
        })}
      </ul>
      {items.some((n) => !n.read_at) && <Button variant="ghost" size="sm" className="mt-2 -ml-2" loading={read.pending} onClick={() => read.run()}>Mark all as read</Button>}
    </>
  );
}
