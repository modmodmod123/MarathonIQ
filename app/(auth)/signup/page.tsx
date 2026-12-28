import type { Metadata } from "next";
import { SignupForm } from "@/components/auth/forms";
import { CountVisit } from "@/components/auth/count-visit";
import { COUNTRIES } from "@/lib/countries";
export const metadata: Metadata = { title: "Create your account" };
export default function Page() {
  return <><CountVisit /><h1 className="display text-[40px] sm:text-5xl">Create your account</h1><p className="mt-2 mb-8 text-soft">Then answer a few questions about your running, and we will build your marathon plan.</p><SignupForm countries={COUNTRIES} /></>;
}
