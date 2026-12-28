export type ProviderId = "garmin" | "apple_health" | "strava" | "whoop";
export interface Provider {
  id: ProviderId;
  name: string;
  /** oauth: can connect once credentials are set. unavailable: cannot be offered yet, with the reason shown to runners. */
  mode: "oauth" | "unavailable";
  brings: string;
  reason?: string;
  oauth?: { authorize: string; token: string; scopes: string[]; clientIdEnv: string; clientSecretEnv: string };
}
/** Facts about provider access were checked on 28 December 2026. See docs/INTEGRATIONS.md for sources and next steps. */
export const PROVIDERS: Provider[] = [
  {
    id: "whoop", name: "WHOOP", mode: "oauth", brings: "Runs, resting heart rate, HRV and sleep",
    oauth: {
      authorize: "https://api.prod.whoop.com/oauth/oauth2/auth", token: "https://api.prod.whoop.com/oauth/oauth2/token",
      scopes: ["offline", "read:recovery", "read:sleep", "read:workout"], clientIdEnv: "WHOOP_CLIENT_ID", clientSecretEnv: "WHOOP_CLIENT_SECRET",
    },
  },
  { id: "garmin", name: "Garmin", mode: "unavailable", brings: "Runs and heart rate", reason: "Garmin has paused new applications for its developer programme. Export a run from Garmin Connect as TCX or GPX and import it instead." },
  { id: "strava", name: "Strava", mode: "unavailable", brings: "Runs", reason: "Strava does not allow its data to be used in apps with AI features or combined with other training data. Import the original file from your watch instead." },
  { id: "apple_health", name: "Apple Health", mode: "unavailable", brings: "Runs, heart rate and sleep", reason: "Apple only shares Health data with iPhone apps, not websites. Enter values by hand or import a TCX or GPX file." },
];
export const providerById = (id: string) => PROVIDERS.find((p) => p.id === id);
