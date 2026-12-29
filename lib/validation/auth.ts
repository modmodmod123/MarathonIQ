import { z } from "zod";

/** Bump when the terms, or what someone is asked to agree to, change materially. Then ask people to accept again. */
export const CONSENT_VERSION = "2026-12-28.2";
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
export const password = z.string().min(10, "Use at least 10 characters.").max(72, "Use 72 characters or fewer.").regex(/[a-z]/i, "Include at least one letter.").regex(/\d/, "Include at least one number.");
export const signupSchema = z.object({
  first_name: z.string().trim().min(1, "Enter your first name.").max(60, "Keep this under 60 characters."),
  email, password,
  preferred_units: z.enum(["metric", "imperial"]),
  timezone: z.string().max(64).default("UTC"),
  terms: z.literal(true, { error: "Please confirm your age and accept the terms to continue." }),
  marketing: z.boolean().default(false),
});
export const guestSchema = signupSchema.pick({ preferred_units: true, timezone: true, terms: true });
export const keepSchema = signupSchema.pick({ first_name: true, email: true, password: true, marketing: true });
export const loginSchema = z.object({ email, password: z.string().min(1, "Enter your password."), stay: z.boolean().default(false) });
export const emailSchema = z.object({ email });
export const newPasswordSchema = z.object({ password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords do not match." });
/** Only same-site paths, so a crafted link can never send someone elsewhere after login. */
export const safeNext = (next: string | null | undefined, fallback = "/app/dashboard") => (next && /^\/(?!\/|\\)[\w\-/?=&%.]*$/.test(next) ? next : fallback);
