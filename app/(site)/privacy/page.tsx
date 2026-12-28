import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { PRIVACY } from "@/lib/legal-text";
export const metadata: Metadata = { title: "Privacy policy", description: "What Marathon IQ knows about you, why, and your choices.", alternates: { canonical: "/privacy" } };
export default function Page() { return <LegalPage title="Privacy policy" content={PRIVACY} />; }
