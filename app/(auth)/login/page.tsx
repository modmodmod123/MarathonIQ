import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/forms";
import { Notice } from "@/components/ui/surface";
export const metadata: Metadata = { title: "Log in" };
export default async function Page({ searchParams }: PageProps<"/login">) {
  const { next, expired } = await searchParams;
  return <><h1 className="mb-8 display text-[40px] sm:text-5xl">Welcome back</h1>{expired && <Notice tone="warning" title="That link has expired or was already used" className="mb-6">Each link works once. If you have opened yours before, your email is confirmed and you can log in below. If not, try logging in and we will offer to send a new link.</Notice>}<LoginForm next={typeof next === "string" ? next : undefined} /></>;
}
