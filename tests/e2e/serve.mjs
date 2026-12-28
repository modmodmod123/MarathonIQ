// Starts the production build against local Supabase, with stand-ins for paid services. Run `npm run build` first.
import { spawn } from "node:child_process";
import { startStubs } from "./stubs.mjs";
startStubs(4010);
const port = process.env.E2E_PORT ?? "3000";
const child = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", port], { stdio: "inherit", env: { ...process.env, STRIPE_SECRET_KEY: "sk_test_stub", STRIPE_WEBHOOK_SECRET: "whsec_e2e", STRIPE_API_HOST: "localhost:4010", SMTP_URL: "smtp://127.0.0.1:54325", EMAIL_FROM: "hello@example.com", ANTHROPIC_API_KEY: "stub", ANTHROPIC_BASE_URL: "http://localhost:4010",
  INTEGRATION_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"), GARMIN_CLIENT_ID: "garmin-id", GARMIN_CLIENT_SECRET: "stand-in", GARMIN_TOKEN_URL: "http://localhost:4010/garmin/token", GARMIN_API_URL: "http://localhost:4010/garmin" } });
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { child.kill(s); process.exit(0); });
child.on("exit", (c) => process.exit(c ?? 0));
