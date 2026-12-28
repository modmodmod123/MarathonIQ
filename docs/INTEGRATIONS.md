# Integrations

The app never says a device is connected unless a token was issued and a first read of data succeeded.

| Service | Status | What it needs |
| --- | --- | --- |
| GPX and TCX files | Works now | Nothing. Works with exports from almost any watch or app |
| WHOOP | Built, and tested against sample data. Not yet tested against WHOOP's live service | A WHOOP developer app |
| Garmin | Not available | Garmin has paused new developer applications |
| Strava | Not available, by choice | See below |
| Apple Health | Not available | A native iPhone app. A website cannot read Apple Health |

Checked in December 2026. Look again before you plan work on one of these.

**Strava.** Its [API policy](https://www.strava.com/legal/api_policy) does not allow its data to be used for AI or for analytics like ours. Connecting it would put the app in breach, so there is no button. Runners can export a GPX file of their own run and import that.

**Garmin.** New access is paused, according to [Terra](https://tryterra.co/blog/garmin-connect-developer-program-pause) and [the5krunner](https://the5krunner.com/2026/09/14/garmin-developer-api-access-paused/). When it reopens, add a provider in `lib/integrations/providers.ts` and a mapper next to `whoop.ts`.

## Turning on WHOOP

1. Create an app in the [WHOOP developer dashboard](https://developer.whoop.com).
2. Set its redirect URL to `https://YOUR_DOMAIN/api/integrations/whoop/callback`.
3. Set `WHOOP_CLIENT_ID`, `WHOOP_CLIENT_SECRET` and `INTEGRATION_ENCRYPTION_KEY`.
4. Connect your own account first, and compare a few runs with the WHOOP app.

Runs, resting heart rate, heart rate variability and sleep are imported. Heart rate, sleep and recovery are kept only while the runner allows health information. Tokens are encrypted with AES-256-GCM in a table that no runner or browser can read. Changing `INTEGRATION_ENCRYPTION_KEY` disconnects everyone.
