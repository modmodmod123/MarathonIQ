/**
 * Who runs Marathon IQ. Irish and EU law require these on the site. They come from the environment, because the repository is public.
 * Never fill a gap with a guess: a missing value shows a visible placeholder, and paid plans stay closed until every required one is set.
 */
export const LEGAL = {
  entity: process.env.NEXT_PUBLIC_LEGAL_ENTITY || null,
  address: process.env.NEXT_PUBLIC_LEGAL_ADDRESS || null,
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL || null,
  phone: process.env.NEXT_PUBLIC_CONTACT_PHONE || null,
  /** Companies only, such as "Registered in Ireland, number 123456". */
  registration: process.env.NEXT_PUBLIC_COMPANY_REGISTRATION || null,
  vat: process.env.NEXT_PUBLIC_VAT_NUMBER || null,
  updated: "29 December 2026",
};
export const legalComplete = () => Boolean(LEGAL.entity && LEGAL.address && LEGAL.email);
/** What a buyer asks for when ordering. The law wants this stated, and repeated in the confirmation, before a paid service starts within the cancellation period. */
export const START_REQUEST = "Please start my paid plan straight away. I know that I can still cancel within 14 days for a full refund, and that this right would end if the service had been fully provided.";
/** Days in which a consumer can cancel a new paid contract without giving a reason. */
export const CANCEL_DAYS = 14;
/** The form accepts a few days more than the legal 14, which covers time zones and periods that end on a weekend or public holiday. */
const GRACE_DAYS = 4;
export const lastCancelDay = (startedAt: string) => new Date(new Date(startedAt).getTime() + CANCEL_DAYS * 864e5);
export const canCancelContract = (startedAt: string | null, now = Date.now()) => Boolean(startedAt) && now < new Date(startedAt!).getTime() + (CANCEL_DAYS + GRACE_DAYS) * 864e5;
