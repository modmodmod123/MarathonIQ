import { LEGAL } from "@/lib/legal";
/** The trader's identity, as Irish and EU law require on a website that sells. Used in the footer, contact page and legal pages. */
export function BusinessDetails({ className }: { className?: string }) {
  if (!LEGAL.entity) return <address className={className} style={{ fontStyle: "normal" }}>Business name and address to be added.</address>;
  return (
    <address className={className} style={{ fontStyle: "normal" }}>
      Marathon IQ is run by {LEGAL.entity}.{LEGAL.address && <> {LEGAL.address}.</>}{LEGAL.registration && <> {LEGAL.registration}.</>}{LEGAL.vat && <> VAT number {LEGAL.vat}.</>}
      {LEGAL.email && <> Email: <a className="underline underline-offset-4" href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>.</>}{LEGAL.phone && <> Phone: <a className="underline underline-offset-4" href={`tel:${LEGAL.phone.replace(/[^\d+]/g, "")}`}>{LEGAL.phone}</a>.</>}
    </address>
  );
}
