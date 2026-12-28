# Integrations

The app never says a device is connected unless a token was issued and a first read of the runner's account succeeded.

| Service | Status | What it needs |
| --- | --- | --- |
| Files from any watch | Works now | Nothing. FIT, TCX, GPX, several at once, or a ZIP such as a whole Garmin account export |
| Garmin | Built, and tested against a stand-in. Not yet tested against Garmin | Garmin's approval, then a client ID and secret |
| WHOOP | Built, and tested against a stand-in. Not yet tested against WHOOP | A WHOOP developer app |
| Polar | Built, and tested against a stand-in. Not yet tested against Polar | A Polar AccessLink client |
| COROS | Not built. Files work | COROS reviews each partner, and asks for an established user base |
| Suunto | Not built. Files work | Suunto's partner programme |
| Strava | Not available, by choice | See below |
| Apple Health | Not available | A native iPhone app. A website cannot read Apple Health |

Checked on 28 December 2026. Look again before you plan work on one of these.

Every connection needs `INTEGRATION_ENCRYPTION_KEY` (`openssl rand -base64 32`). Tokens are encrypted with AES-256-GCM in a table that no runner or browser can read. Changing the key disconnects everyone and changes the Garmin data address. Each connection also has a switch in Admin, System.

## Garmin

Garmin [reopened its developer programme](https://www.dcrainmaker.com/2026/10/garmin-connect-api-revamps-connect-developer.html) in October 2026. The [Starter tier](https://developer.garmin.com/gc-developer-program/overview/) is reported to be free for up to about 1,000 connected runners. Garmin itself only says capacity is limited. Above that is Enterprise, reported as a $1,000 entry fee plus a negotiated monthly price.

1. Fill in the [access request form](https://www.garmin.com/en-US/forms/StarterGarminConnectDeveloperAccess/). You need a live website and a public privacy policy (`/privacy`). Ask for the Activity API and the Health API.
2. Say plainly, and get an answer in writing, that:
   - Marathon IQ charges for subscriptions. The [agreement](https://developerportal.garmin.com/sites/default/files/Garmin%20Connect%20Developer%20Program%20Agreement.pdf) (5.2e) does not allow income from the API without Garmin's written permission.
   - with the runner's consent, a training summary goes to Anthropic so the AI coach can answer. It is not used to train models.
3. Create an app in the Garmin portal. Redirect URL: `https://YOUR_DOMAIN/api/integrations/garmin/callback`.
4. Set `GARMIN_CLIENT_ID` and `GARMIN_CLIENT_SECRET`, and deploy.
5. Open Admin, System. Copy the Garmin data address shown there into the portal for: activities, dailies, sleeps, HRV, deregistrations and user permissions. Choose push delivery. Garmin does not sign its messages, so this address is a secret.
6. Connect your own account, sync your watch, and compare the run with Garmin Connect.

Starter access sends only new data, so runners import older runs from files. Garmin's [brand rules](https://developer.garmin.com/brand-guidelines/api-brand-guidelines/) ask for a credit wherever its data is shown or used. The app adds it to the dashboard, progress, fitness, recovery, coach and report pages, and names the watch next to each run.

## WHOOP

1. Create an app in the [WHOOP developer dashboard](https://developer.whoop.com). Access is free at the moment.
2. Set its redirect URL to `https://YOUR_DOMAIN/api/integrations/whoop/callback`, with the scopes `offline`, `read:recovery`, `read:sleep` and `read:workout`.
3. Set `WHOOP_CLIENT_ID` and `WHOOP_CLIENT_SECRET`, and deploy.
4. Connect your own account first, and compare a few runs with the WHOOP app.

A new app is [limited to 10 people](https://tryterra.co/blog/whoop-api-data-access-permissions-limitations-2026) until WHOOP approves it. Developers [report waiting months](https://www.community.whoop.com/t/no-response-on-api-app-approval-to-raise-the-10-user-limit/15246?page=2), so apply early. WHOOP's [terms](https://developer.whoop.com/api-terms-of-use/) do not allow its data to train or improve language models, or to compete with WHOOP, or to give medical advice. They also restrict keeping permanent copies unless the member authorises it. Have the lawyer who reviews the privacy policy check these points.

## Polar

1. Create a client at [admin.polaraccesslink.com](https://admin.polaraccesslink.com) with a Polar Flow account. It is [free at the moment](https://www.polar.com/en/legal/polar-api-agreement).
2. Redirect URL: `https://YOUR_DOMAIN/api/integrations/polar/callback`.
3. Set `POLAR_CLIENT_ID` and `POLAR_CLIENT_SECRET`, and deploy.

Polar gives only runs uploaded after the runner connects, from the last 30 days. Its agreement does not allow a service that competes with Polar's own, so ask Polar if you are unsure.

## Files

Files are read in the runner's browser. Only the date, distance, time and heart rate of each run are sent to the server, which checks them again. Rides, swims and other files in an export are skipped, and runs older than two years are left out.

## The same run from two places

A run that was logged by hand and also synced, or that comes from two devices, counts once. The runner's own entry wins, and gaps such as heart rate are filled in from the device. See `mergeActivities` in `lib/training/stats.ts`.

## Paid services that bundle many devices

Not needed now. They charge from about $300 to $500 a month ([price comparison](https://sahha.ai/blog/wearable-api-pricing-billable-user/), written by one of them), and Garmin's agreement does not let a company pass its data to a service Garmin has not approved. If you consider one, get its Garmin position in writing first.

## Strava

Its [API policy](https://www.strava.com/legal/api_policy) does not allow its data to be used for AI or for analytics like ours. Connecting it would put the app in breach, so there is no button.
