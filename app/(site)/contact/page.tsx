import type { Metadata } from "next";
import { ContactForm } from "@/components/site/contact-form";
import { PageIntro, Section } from "@/components/site/parts";
import { getUserId } from "@/lib/auth";
import { LEGAL } from "@/lib/legal";
export const metadata: Metadata = { title: "Contact", description: "Get help with Marathon IQ, billing or your data.", alternates: { canonical: "/contact" } };
export default async function Page() {
  return <><PageIntro title="Contact us">Questions, problems or ideas. We read every message.</PageIntro><Section className="grid gap-12 pt-8 sm:pt-10 lg:grid-cols-[1.6fr_1fr]"><ContactForm email={(await getUserId())?.email ?? ""} /><div className="space-y-6 text-soft"><div><h2 className="font-semibold text-ink">Not for emergencies</h2><p className="mt-1">We cannot give medical advice. If you feel unwell, contact a doctor. In an emergency, call your local emergency number.</p></div><div><h2 className="font-semibold text-ink">Your data</h2><p className="mt-1">You can export or delete your data yourself in Settings. Choose the privacy topic for any other request.</p></div>{LEGAL.email && <div><h2 className="font-semibold text-ink">Email</h2><p className="mt-1"><a className="underline underline-offset-4" href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a></p></div>}</div></Section></>;
}
