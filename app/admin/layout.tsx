import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/admin/forms";
import { Wordmark } from "@/components/ui/surface";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "Admin", template: "%s, admin" }, robots: { index: false } };
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return <div className="wrap-page pb-20"><header className="flex h-16 items-center justify-between"><Link href="/admin" aria-label="Admin home"><Wordmark /></Link><Link href="/app/dashboard" className="text-[15px] text-soft hover:text-ink">Back to the app</Link></header><AdminNav /><main id="main" className="pt-8">{children}</main></div>;
}
