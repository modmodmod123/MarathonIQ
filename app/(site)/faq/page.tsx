import type { Metadata } from "next";
import Link from "next/link";
import { FAQS, FaqList, FinalCta, PageIntro, Section } from "@/components/site/parts";
export const metadata: Metadata = { title: "FAQ", description: "Answers about plans, devices, the AI coach, privacy and billing.", alternates: { canonical: "/faq" } };
export default function Page() { return <><PageIntro title="Questions and answers">Something missing? <Link href="/contact" className="text-ink underline underline-offset-4">Ask us</Link>.</PageIntro><Section className="pt-8 sm:pt-10"><div className="max-w-3xl"><FaqList items={FAQS} /></div></Section><FinalCta /></>; }
