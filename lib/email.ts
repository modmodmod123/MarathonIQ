import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/lib/env";

let transport: Transporter | null = null;
export const emailReady = () => Boolean(env.smtpUrl && env.emailFrom);
/** Sends a plain-text email. Throws when it could not be handed over, so callers can record that and try again later. */
export async function sendEmail(m: { to: string; subject: string; text: string; attachments?: { filename: string; content: string }[] }) {
  if (!emailReady()) throw Object.assign(new Error("Email is not configured"), { code: "email_missing" });
  transport ??= nodemailer.createTransport(env.smtpUrl!, { connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000 } as never);
  await transport.sendMail({ from: { name: "Marathon IQ", address: env.emailFrom! }, ...m });
}
