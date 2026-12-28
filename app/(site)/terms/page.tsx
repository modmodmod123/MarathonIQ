import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { TERMS } from "@/lib/legal-text";
export const metadata: Metadata = { title: "Terms and conditions", description: "The contract between you and Marathon IQ, including your right to cancel.", alternates: { canonical: "/terms" } };
export default function Page() { return <LegalPage title="Terms and conditions" content={TERMS} />; }
