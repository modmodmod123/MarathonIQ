import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PasswordForm } from "@/components/auth/forms";
import { getUserId } from "@/lib/auth";
export const metadata: Metadata = { title: "Choose a new password" };
export default async function Page() {
  if (!(await getUserId())) redirect("/forgot-password?expired=1");
  return <><h1 className="mb-8 text-3xl font-bold tracking-tight">Choose a new password</h1><PasswordForm onDone="dashboard" /></>;
}
