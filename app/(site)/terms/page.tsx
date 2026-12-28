import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { LEGAL } from "@/lib/legal";
export const metadata: Metadata = { title: "Terms", alternates: { canonical: "/terms" } };
export default function Page() {
  return <LegalPage title="Terms of service" content={`
## The agreement

These terms are between you and ${LEGAL.entity ?? "[Company name and address to be added]"}. By creating an account you accept them. You must be 18 or over.

## Health and safety

Marathon IQ gives general training guidance. It is not medical advice, and it is not a medical device. Running a marathon carries risk, including serious injury.

- Talk to a doctor before you start if you have a health condition, are pregnant, take medication that affects exercise, or have been inactive.
- Stop and get medical help for chest pain, fainting or unusual breathlessness.
- You decide whether to do a session. Use your judgement on the day.

## Your account

Give accurate information, keep your password private, and use the service only for yourself. Do not try to break, copy or overload it.

## Estimates and AI

Paces, predictions, readiness and the Marathon IQ Score are estimates. The AI coach can make mistakes. Do not rely on either for medical or safety decisions.

## Subscriptions

- Paid plans renew automatically each month or year until you cancel.
- You can cancel at any time from the Subscription page. You keep access until the end of the period you paid for.
- If a payment fails, we retry and keep your access open for 7 days.
- If we change a price, we will tell you before your next renewal.

## Your right to withdraw

If you are a consumer in the European Union, you normally have 14 days to withdraw from an online purchase. Use the [contact page](/contact) and choose the billing topic. We will refund you through the original payment method.

## Refunds

Outside the withdrawal period, we do not normally refund part of a period. If something went wrong on our side, tell us and we will put it right. Your legal rights are not affected.

## Content

Our articles, software and design belong to us or our licensors. Your data belongs to you.

## Our responsibility

We provide the service with reasonable care but cannot promise that it will always be available or free of errors. Nothing in these terms limits liability that cannot be limited by law, including for death or personal injury caused by negligence.

## Ending the agreement

You can delete your account at any time in Settings. We may suspend an account that breaks these terms.

## Law

These terms follow the law of ${"[jurisdiction to be confirmed]"}. If you are a consumer, you keep the protection of the law where you live.
`} />;
}
