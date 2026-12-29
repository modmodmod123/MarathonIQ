import { STAY_SECONDS } from "@/lib/supabase/cookies";
import { CANCEL_DAYS, LEGAL } from "@/lib/legal";

// The legal pages as text, so the emails that confirm a contract can carry exactly the same terms. Keep each statement true of the code.
const who = `**${LEGAL.entity ?? "[Business name to be added]"}**, ${LEGAL.address ?? "[business address to be added]"}`;
const reach = `Email: ${LEGAL.email ?? "[contact email to be added]"}${LEGAL.phone ? `. Phone: ${LEGAL.phone}` : ""}. You can also use the [contact page](/contact).`;
const numbers = [LEGAL.registration, LEGAL.vat && `VAT number ${LEGAL.vat}`].filter(Boolean).join(". ");
const stayDays = STAY_SECONDS / 86400;

export const PRIVACY = `
This policy explains what Marathon IQ knows about you, why, who else sees it, and what you can do about it.

## Who is responsible

${who}, runs Marathon IQ and is the controller of your personal data. ${reach}

## What we collect

- **Account.** First name, email address, password (stored only as a one-way hash), time zone and preferred units. If you continue as a guest, we store no email address or password of yours.
- **Training profile.** Date of birth, running experience, recent mileage, race results, training days, equipment and marathon goal, including where the race is and, if you add them, its start time and the heights along its course.
- **Training.** Your plan, logged sessions with any notes, runs you add or import, and your race-day plan.
- **Health information, only if you agree.** Heart rate, fitness test values, sleep, daily check-ins, pain reports, a current limitation, and whether you have had a running injury.
- **Connected devices, only if you connect one.** Your runs and the device name and, if you agreed to health information, resting heart rate, heart rate variability and sleep. We do not store your route.
- **Coach conversations,** if you turn on the AI coach.
- **Billing,** if you buy a plan. Your subscription status, Stripe customer number and any cancellation you send us. Stripe holds your card details. We never see them.
- **Contact messages.** Your name, email address and what you write.
- **Use of the app.** Simple events such as "plan generated", linked to your account and never containing health values. We also count visits to the sign-up page without recording who visited.
- **Security.** To stop abuse we keep a scrambled code made from your IP address, account or email address, for about a day. Our hosting providers also keep short-lived server logs that include IP addresses.

When you import files, they are read on your own device. We receive the date, distance, time and heart rate of each run, never the file or your route. A course file is read the same way: we receive only the heights, never the route. Looking up a town uses a list inside Marathon IQ, so it is not sent to any other company.

You need to give us the account details, date of birth, running experience, training days and goal, because we cannot build a plan without them. Everything else is optional.

## Why we use it, and our legal basis

- **To provide your account, plan and subscription:** we need this to perform our contract with you.
- **To use health information for your plan, readiness and charts:** your explicit consent.
- **To run the AI coach, including any health information in your question or training summary:** your explicit consent.
- **To send training tips and news by email:** your consent.
- **To answer messages, keep the service secure, fix errors and see which features are used:** our legitimate interest in running a safe and useful service. You can object at any time.
- **To keep payment and cancellation records:** our legal obligations, and our legitimate interest in being able to deal with legal claims.

You can withdraw a consent at any time in Settings, under Privacy. Turning off health information deletes it. Turning off the AI coach deletes your conversations. Withdrawing does not make what we did before unlawful.

## The AI coach

The coach is an artificial intelligence system, not a person. It is off until you turn it on. When you ask something, your question, the recent messages in that conversation and a summary of your training go to Anthropic, which processes them to write an answer. The summary covers your goal, schedule, logged sessions, race results and schedule notes and, if you agreed to health information, recent check-ins, pain reports and whether you have a limitation. It can include data from a connected device. It leaves out your name, email address and date of birth. Please leave names and medical details out of your questions.

Anthropic's commercial terms do not allow it to train its models on this data. It normally deletes it within 30 days, and may keep it longer where the law or its safety rules require. Conversations stay in your Marathon IQ account until you delete them, turn off the coach, or for 12 months after the last message.

## Who else handles your data

- **Supabase** hosts the database and sign-in. The database is in Ireland.
- **Vercel** hosts the website.
- **Stripe** takes payments, and is also responsible in its own right for some of what it does with payment data.
- **Anthropic** powers the AI coach, if you turn it on.
- **Our email provider** delivers account and contract emails.
- **Garmin, Polar or WHOOP,** only if you connect one of them. They send us your data. We send them nothing about your training.

We do not sell your data, and we do not use it for advertising. We share it with authorities only when the law requires it.

Some of these companies are based in the United States or use staff and systems there. Where your data leaves the European Economic Area, it is protected by a European Commission adequacy decision or by the Commission's standard contractual clauses. Contact us if you would like a copy.

## How long we keep it

- Account and training data: until you delete your account.
- Guest plans: until you delete them, or about ${stayDays} days after your last visit.
- Health information: until you withdraw consent or delete your account.
- Coach conversations: 12 months after the last message, or sooner if you delete them.
- Coach usage records, without message text: 12 months.
- Usage events: 14 months.
- Error records, without personal data: 90 days.
- Notifications in the app: 6 months.
- Contact messages: 24 months after we close them.
- Cancelled contracts: 6 years, the usual time limit for contract claims and tax records in Ireland. We keep these even if you delete your account.

Deleting your account removes your other data from the live database straight away. Copies in backups disappear on our hosting provider's schedule.

## Your rights

You can ask us to show you your data, correct it, delete it, restrict its use or give you a copy to take elsewhere. You can object to anything we do on the basis of legitimate interest. You can export your data, delete it and change your consents yourself in Settings. For anything else, use the [contact page](/contact) and choose the privacy topic. It is free, and we answer within one month.

You can also complain to a data protection authority, in the country where you live or work. In Ireland that is the [Data Protection Commission](https://www.dataprotection.ie).

## Decisions made by software

Your training plan, readiness and suggestions are calculated by software from what you enter and log. They have no legal effect on you. You can change or ignore any of them, and no suggested change is applied until you accept it.

## Cookies

We use only cookies the site needs to work. The [cookie policy](/cookies) lists every one.

## Age

Marathon IQ is only for people aged 18 and over. If you think a younger person has an account, tell us and we will delete it.

## Changes

If we change this policy in a way that matters to you, we will tell you in the app or by email before the change applies.
`;

export const COOKIES = `
Cookies are small files a website stores on your device. Marathon IQ uses only the ones it needs to work. There are no advertising, analytics or social media cookies, and no other company can place a cookie through our pages.

## Why there is no cookie banner

Irish and EU rules ask for your consent before a site stores anything that is not strictly necessary for a service you asked for. We store nothing like that, so there is nothing to accept or refuse. If we ever want to add a cookie that is not necessary, we will ask you first, and it will stay off until you say yes.

## What we store

- **Login (names starting with "sb-").** Keeps you signed in as you move between pages. Set when you confirm your email or log in. Removed when you log out, or when you close your browser unless you tick "Keep me signed in" or continue as a guest.
- **Keep me signed in ("miq_stay").** Remembers that you ticked that box. It and the login cookies then last up to ${stayDays} days after your last visit. Set only if you tick the box, or if you continue as a guest, because the cookie is then the only way back to your plan.
- **Device connection (names starting with "oauth_").** Protects you while you connect a service such as Garmin. Lasts up to 10 minutes. Set only when you press Connect.
- **Workout timer (names starting with "miq-session-").** Kept in your browser's local storage, not in a cookie, so a session's stopwatch survives a locked screen. It never leaves your device. Set only when you press Start workout, and removed when you save or discard the session.

All of these are set by Marathon IQ itself.

## When you leave our site

Payments happen on Stripe's own pages, and device connections on the pages of Garmin, Polar or WHOOP. Those sites have their own cookies and policies.

## Your control

You can delete or block cookies in your browser's settings. If you block ours, you will not be able to log in, but the public pages still work.

## Questions

${reach} The [privacy policy](/privacy) explains how we handle personal data.
`;

export const TERMS = `
## The agreement

These terms are a contract between you and ${who}. ${numbers ? `${numbers}. ` : ""}${reach}

You accept them when you create an account or continue as a guest. You must be 18 or over. Marathon IQ is for personal use, not for use in a business.

## What you get

Marathon IQ is an online service that builds a marathon training plan from what you tell it, suggests changes as you train, and offers articles and, on paid plans, an AI coach and more analysis. The [pricing page](/pricing) shows what each plan includes. You need an up-to-date web browser and an internet connection.

## Health and safety

Marathon IQ gives general training guidance. It is not medical advice, and it is not a medical device. It cannot diagnose, treat or prevent any condition, or tell you whether it is safe for you to run. Running a marathon carries risk, including serious injury.

- Talk to a doctor before you start if you have a health condition, are pregnant, take medication that affects exercise, or have been inactive.
- Stop and get medical help for chest pain, fainting or unusual breathlessness.
- Tell us accurately about injuries and limitations, because the plan depends on it.
- You decide whether to do a session. Use your judgement on the day.

## Your account

Give accurate information, keep your password private, and use the service only for yourself. Do not break the law with it, try to get at other people's data, disrupt it or copy it on a large scale.

## Estimates and AI

Paces, predictions, readiness and similar figures are estimates, not promises. We do not guarantee a finish time, a result or that you will avoid injury. The coach is an artificial intelligence system and can make mistakes. Do not rely on it for medical or safety decisions.

## Paid plans

- The price shown is the full price you pay, including any VAT.
- You pay at the start of each month or year. The plan renews at the same price for the same length of time until you cancel. There is no minimum term beyond the month or year you have paid for.
- You can stop the renewal at any time under Subscription. You keep access until the end of the period you paid for.
- If a payment fails, we retry and keep your access open for 7 days.
- If we want to change your price, we will email you at least 30 days before the renewal it applies to, so you can cancel first.

## Your right to cancel within ${CANCEL_DAYS} days

You can cancel a new paid contract within ${CANCEL_DAYS} days of the day you ordered it, without giving any reason. This is separate from stopping a renewal.

- **How.** Use the button "Cancel contract here" under [Subscription](/app/subscription). You can also write to us by email, by post or through the [contact page](/contact), or use the form at the end of these terms. It is enough to send your message before the ${CANCEL_DAYS} days end.
- **What we send you.** If you use the button, we email you straight away to confirm what you sent and when.
- **What happens.** The paid plan ends at once and you move to the Free plan. We refund everything you paid under that contract, even if you have already used it, within 14 days, to the card or account you paid with, at no cost to you.

## Refunds after that

We do not normally refund part of a month or year once the ${CANCEL_DAYS} days have passed. This does not affect the rights below.

## If something is wrong with the service

The law says a digital service must match its description, be fit for its purpose and be of the quality you can reasonably expect. If it is not, you can ask us to put it right free of charge. If we cannot, or do not within a reasonable time, you may be entitled to a lower price or to end the contract and get money back. Nothing in these terms takes away those rights.

## Complaints

Tell us first through the [contact page](/contact). We aim to reply within 5 working days. In Ireland, the [Competition and Consumer Protection Commission](https://www.ccpc.ie) explains your rights, and you may be able to use the small claims procedure. If you live elsewhere in the EU, your [European Consumer Centre](https://www.eccireland.ie) can help for free.

## Content

Our articles, software and design belong to us or our licensors. You may use them for your own training. What you enter and log belongs to you. We may use it only to provide the service, as the [privacy policy](/privacy) explains.

## Other companies' services

Garmin, Polar, WHOOP and other names belong to their owners. Marathon IQ is not run or endorsed by them. A connection can stop working if they change or withdraw it. You can still log runs by hand or import files.

## Our responsibility

We provide the service with reasonable care and skill. We are responsible for loss you suffer that is a foreseeable result of our breaking this contract or not taking that care. We are not responsible for loss that was not foreseeable, that we did not cause, or that relates to a business.

Nothing in these terms limits our liability where the law does not allow it. That includes death or personal injury caused by our negligence, fraud, and your rights as a consumer.

## Changes

We may change the service or these terms for a good reason, such as a new feature, a security need or a change in the law. If a change matters to you, we will email you at least 30 days ahead. If you do not agree, you can cancel before it applies and we will refund the unused part of what you paid.

## Ending the agreement

You can delete your account at any time in Settings. We may suspend or close an account that seriously or repeatedly breaks these terms. Unless there is an urgent reason, we will warn you first and tell you why. If we close Marathon IQ, we will give you at least 30 days' notice to export your data and refund the unused part of what you paid.

## Law

These terms follow the law of Ireland, and the Irish courts can deal with disputes. If you are a consumer living in another country, you keep the protection of the mandatory rules of the country where you live and can bring a case in its courts.

## Cancellation form

You can copy this form and send it to us if you want to cancel, but you do not have to use it.

To ${LEGAL.entity ?? "[business name]"}, ${LEGAL.address ?? "[address]"}, ${LEGAL.email ?? "[email]"}:

I give notice that I cancel my contract for the supply of the following service: Marathon IQ [plan name].

Ordered on: [date]

Name: [your name]

Address: [your address]

Date: [today's date]
`;

export const ACCESSIBILITY = `
We want everyone who can train for a marathon to be able to use Marathon IQ.

## What we aim for

We build to the Web Content Accessibility Guidelines (WCAG) 2.2, level AA. That includes:

- using every part of the site with a keyboard, with a visible outline showing where you are
- labels on every form field, and error messages that say what to fix
- text with enough contrast to read, that can be enlarged without breaking the page
- a table behind every chart, and never relying on colour alone
- less movement if your device asks for reduced motion.

## How we check

Automated accessibility tests run on every page, at phone and computer size, whenever the code changes. Automated tests cannot find everything, and the site has not yet had an independent audit or been tested by people who use assistive technology every day. So we do not claim full conformance.

## If something does not work for you

Tell us through the [contact page](/contact): which page, what happened, and the browser or assistive technology you use. We will reply, try to fix it, and give you the information another way in the meantime.

## Payments

Payments take place on Stripe's own pages, which we do not control.
`;
