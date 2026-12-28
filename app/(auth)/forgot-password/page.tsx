import type { Metadata } from "next";
import { ForgotForm } from "@/components/auth/forms";
import { Notice } from "@/components/ui/surface";
export const metadata: Metadata = { title: "Reset your password" };
export default async function Page({ searchParams }: PageProps<"/forgot-password">) {
  const { expired } = await searchParams;
  return <><h1 className="text-3xl font-bold tracking-tight">Reset your password</h1><p className="mt-2 mb-8 text-soft">Enter your email and we will send you a link to choose a new one.</p>{expired && <Notice tone="warning" title="That reset link has expired" className="mb-6">Request a new one below.</Notice>}<ForgotForm /></>;
}
