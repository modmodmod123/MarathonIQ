import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/forms";
import { Notice } from "@/components/ui/surface";
export const metadata: Metadata = { title: "Log in" };
export default async function Page({ searchParams }: PageProps<"/login">) {
  const { next, expired } = await searchParams;
  return <><h1 className="mb-8 text-3xl font-bold tracking-tight">Welcome back</h1>{expired && <Notice tone="warning" title="That link has expired or was already used" className="mb-6">If your email is confirmed, log in below. Otherwise try logging in and we will offer to send a new link.</Notice>}<LoginForm next={typeof next === "string" ? next : undefined} /></>;
}
