export type ProviderId = "garmin" | "apple_health" | "strava" | "whoop" | "polar";
export interface Provider {
  id: ProviderId;
  name: string;
  /** oauth: can connect once credentials are set. unavailable: cannot be offered, with the reason shown to runners. */
  mode: "oauth" | "unavailable";
  brings: string;
  reason?: string;
  oauth?: {
    authorize: string; token: string; scopes: string[]; clientIdEnv: string; clientSecretEnv: string;
    /** How the token request proves who we are: credentials in the body, or in a Basic header. */
    auth: "body" | "basic";
    pkce?: boolean;
    /** push: the service sends new data to us. Otherwise we ask for it. */
    push?: boolean;
  };
}
/** Facts about provider access were checked on 28 December 2026. See docs/INTEGRATIONS.md for sources and next steps. */
export const PROVIDERS: Provider[] = [
  {
    id: "garmin", name: "Garmin", mode: "oauth", brings: "New runs, resting heart rate, HRV and sleep, soon after your watch syncs with Garmin Connect.",
    oauth: { authorize: "https://connect.garmin.com/oauth2Confirm", token: "https://connectapi.garmin.com/di-oauth2-service/oauth/token", scopes: [], clientIdEnv: "GARMIN_CLIENT_ID", clientSecretEnv: "GARMIN_CLIENT_SECRET", auth: "body", pkce: true, push: true },
  },
  {
    id: "whoop", name: "WHOOP", mode: "oauth", brings: "Runs, resting heart rate, HRV and sleep.",
    oauth: { authorize: "https://api.prod.whoop.com/oauth/oauth2/auth", token: "https://api.prod.whoop.com/oauth/oauth2/token", scopes: ["offline", "read:recovery", "read:sleep", "read:workout"], clientIdEnv: "WHOOP_CLIENT_ID", clientSecretEnv: "WHOOP_CLIENT_SECRET", auth: "body" },
  },
  {
    id: "polar", name: "Polar", mode: "oauth", brings: "New runs, overnight HRV and sleep from Polar Flow.",
    oauth: { authorize: "https://flow.polar.com/oauth2/authorization", token: "https://polarremote.com/v2/oauth2/token", scopes: ["accesslink.read_all"], clientIdEnv: "POLAR_CLIENT_ID", clientSecretEnv: "POLAR_CLIENT_SECRET", auth: "basic" },
  },
  { id: "strava", name: "Strava", mode: "unavailable", brings: "Runs", reason: "Strava does not allow its data to be used in apps with AI features or combined with other training data. Import the original file from your watch instead." },
  { id: "apple_health", name: "Apple Health", mode: "unavailable", brings: "Runs, heart rate and sleep", reason: "Apple only shares Health data with iPhone apps, not websites. Enter values by hand or import a file." },
];
export const providerById = (id: string) => PROVIDERS.find((p) => p.id === id);
