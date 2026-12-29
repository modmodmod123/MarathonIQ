import type { Metadata } from "next";
import { GuestForm } from "@/components/auth/guest";
export const metadata: Metadata = { title: "Continue as guest" };
export default function Page() {
  return <><h1 className="display text-[40px] sm:text-5xl">Continue as guest</h1><p className="mt-2 mb-8 text-soft">Build your marathon plan without an email address or password. You can create an account later and keep everything.</p><GuestForm /></>;
}
