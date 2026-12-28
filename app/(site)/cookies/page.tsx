import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { COOKIES } from "@/lib/legal-text";
export const metadata: Metadata = { title: "Cookie policy", description: "Every cookie Marathon IQ uses, and why there is no banner.", alternates: { canonical: "/cookies" } };
export default function Page() { return <LegalPage title="Cookie policy" content={COOKIES} />; }
