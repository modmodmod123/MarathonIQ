import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { LEGAL } from "@/lib/legal";
export const metadata: Metadata = { title: "Privacy", alternates: { canonical: "/privacy" } };
export default function Page() {
  return <LegalPage title="Privacy policy" content={`
## Who is responsible

${LEGAL.entity ?? "[Company name and address to be added]"} runs Marathon IQ and is the controller of your personal data. ${LEGAL.email ? `Contact: ${LEGAL.email}.` : "Use the [contact page](/contact) to reach us."}

## What we store

- **Account.** First name, email address, country, time zone and a one-way hash of your password.
- **Training profile.** Date of birth, running background, race results, availability and goal.
- **Training.** Your plan, logged sessions, runs you add or import, race-day plan and notes.
- **Health information, only with your consent.** Height, weight, heart rate, sleep, check-ins, injuries and pain reports.
- **Coach conversations,** if you use the AI coach.
- **Billing.** Your subscription status and Stripe customer number. Stripe holds your card details. We never see them.
- **Use of the app.** Simple events such as "plan generated". They never contain health values. We also count visits to the sign-up page, without anything that identifies the visitor.

When you import files, they are read on your own device. We receive only the date, distance, time and heart rate of each run, never the file or your route.

When you connect a device, we receive your runs and the device name, and, if you allow health information, heart rate, resting heart rate, heart rate variability and sleep. We do not store your route. Disconnecting ends our access at that service and deletes our access keys. Data already imported stays until you delete it.

## Why, and on what legal basis

- To provide your plan and account: performance of our contract with you.
- To use health information: your explicit consent, which you can withdraw at any time in Settings. Withdrawing deletes the data.
- To use the AI coach: your consent.
- To send tips and news by email: your consent.
- To keep the service secure and understand which features are used: our legitimate interest.
- To keep billing records: our legal obligations.

## The AI coach

If you turn it on, your question and a summary of your training go to Anthropic, an artificial intelligence provider, which processes them to write an answer. The summary can include runs, sleep and heart data from a connected device such as Garmin, Polar or WHOOP. It is used to answer you and never to train AI models. You can turn the coach off at any time in Settings. The summary leaves out your name, email address, date of birth and injury notes. We record that a request was made, but not its text, in our audit log. Conversations are stored in your account until you delete them, or for 12 months after the last message.

## Who else processes data

- **Supabase** hosts the database and sign-in.
- **Vercel** hosts the website.
- **Stripe** handles payments.
- **Anthropic** powers the AI coach, if you turn it on.
- **Garmin, Polar or WHOOP,** only if you connect one of them. They send us your data. We send them nothing about your training.

We do not sell your data and we do not use it for advertising. Some providers may process data outside the European Economic Area under approved safeguards.

## How long we keep it

- Account and training data: until you delete your account.
- Usage events: 14 months.
- Coach audit records: 12 months.
- Error records, which contain no personal data: 90 days.
- Notifications: 6 months.
- Contact messages: 24 months after they are closed.

Deleting your account removes your data from the live database straight away. Backups expire on our hosting provider's schedule.

## Your rights

You can see and correct your data in the app, download it, delete it, withdraw consent, and object to or restrict its use. Export and deletion are in Settings. For anything else, use the [contact page](/contact). You can also complain to your data protection authority. In Ireland, that is the Data Protection Commission.

## Decisions made by software

Your training plan is calculated by software. It has no legal effect on you, and you can change or ignore any part of it.

## Cookies

We use only the cookies needed to keep you signed in and to connect a device safely. There are no advertising or tracking cookies.

## Age

Marathon IQ is for people aged 18 and over.
`} />;
}
