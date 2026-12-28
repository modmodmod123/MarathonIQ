import { existsSync } from "node:fs";
// Integration tests need the local Supabase stack: `npm run db:start`, with its keys in .env.local.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) throw new Error("Integration tests only run against a local Supabase. NEXT_PUBLIC_SUPABASE_URL points somewhere else.");
process.env.STRIPE_SECRET_KEY = "sk_test_stub"; process.env.STRIPE_WEBHOOK_SECRET = "whsec_test"; process.env.STRIPE_API_HOST = "localhost:4011";
process.env.ANTHROPIC_API_KEY = "stub"; process.env.ANTHROPIC_BASE_URL = "http://localhost:4011";
Object.assign(process.env, { NEXT_PUBLIC_LEGAL_ENTITY: "Test Business (not real)", NEXT_PUBLIC_LEGAL_ADDRESS: "1 Test Street, Testville", NEXT_PUBLIC_CONTACT_EMAIL: "owner@example.com", SMTP_URL: "smtp://127.0.0.1:54325", EMAIL_FROM: "hello@example.com" });
process.env.CRON_SECRET = "test-cron"; process.env.INTEGRATION_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
for (const p of ["GARMIN", "WHOOP", "POLAR"]) Object.assign(process.env, { [`${p}_CLIENT_ID`]: `${p.toLowerCase()}-id`, [`${p}_CLIENT_SECRET`]: "stand-in", [`${p}_TOKEN_URL`]: `http://localhost:4012/${p.toLowerCase()}/token`, [`${p}_API_URL`]: `http://localhost:4012/${p.toLowerCase()}` });
