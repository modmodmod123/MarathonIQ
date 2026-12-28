import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { ACCESSIBILITY } from "@/lib/legal-text";
export const metadata: Metadata = { title: "Accessibility", description: "How we make Marathon IQ usable for everyone, and how to report a problem.", alternates: { canonical: "/accessibility" } };
export default function Page() { return <LegalPage title="Accessibility" content={ACCESSIBILITY} />; }
