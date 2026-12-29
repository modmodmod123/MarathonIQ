import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/forms";
import { Notice } from "@/components/ui/surface";
import { getUserId } from "@/lib/auth";
export const metadata: Metadata = { title: "Log in" };
export default async function Page({ searchParams }: PageProps<"/login">) {
  const { next, expired } = await searchParams, guest = (await getUserId())?.guest;
  return <><h1 className="mb-8 display text-[40px] sm:text-5xl">Welcome back</h1>{expired && <Notice tone="warning" title="That link has expired or was already used" className="mb-6">Each link works once. If you have opened yours before, your email is confirmed and you can log in below. If not, try logging in and we will offer to send a new link.</Notice>}{guest && <Notice tone="warning" title="You have a guest plan in this browser" className="mb-6">Logging in to another account leaves it behind for good. To keep it, <Link className="underline underline-offset-4" href="/app/save-plan">create an account for it</Link> instead.</Notice>}<LoginForm next={typeof next === "string" ? next : undefined} /></>;
}
