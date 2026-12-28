import { z } from "zod";

/** Bump when the terms or privacy policy change materially, and ask people to accept again. */
export const CONSENT_VERSION = "2026-12-28";
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
export const password = z.string().min(10, "Use at least 10 characters.").max(72, "Use 72 characters or fewer.").regex(/[a-z]/i, "Include at least one letter.").regex(/\d/, "Include at least one number.");
export const signupSchema = z.object({
  first_name: z.string().trim().min(1, "Enter your first name.").max(60, "Keep this under 60 characters."),
  email, password,
  country: z.string().regex(/^[A-Z]{2}$/, "Choose your country."),
  preferred_units: z.enum(["metric", "imperial"]),
  timezone: z.string().max(64).default("UTC"),
  terms: z.literal(true, { error: "Please accept the terms and privacy policy to continue." }),
  marketing: z.boolean().default(false),
});
export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password.") });
export const emailSchema = z.object({ email });
export const newPasswordSchema = z.object({ password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords do not match." });
/** Only same-site paths, so a crafted link can never send someone elsewhere after login. */
export const safeNext = (next: string | null | undefined, fallback = "/app/dashboard") => (next && /^\/(?!\/|\\)[\w\-/?=&%.]*$/.test(next) ? next : fallback);
