import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

if (existsSync(".env.local")) process.loadEnvFile(".env.local"); // The tests prepare data in the local Supabase.

const port = Number(process.env.E2E_PORT ?? 3000);
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 7_000 },
  workers: 3,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`,
    // Set CHROMIUM_PATH to use a browser that is already installed.
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
    actionTimeout: 6_000, screenshot: "only-on-failure", trace: "retain-on-failure" },
  // Sign-up tests flip a switch that every other test depends on, so they run after the rest.
  projects: [{ name: "app", testIgnore: /signup\.spec/ }, { name: "signup", testMatch: /signup\.spec/, dependencies: ["app"] }],
  // Uses a running server when there is one, otherwise starts the production build with stand-ins for Stripe and the AI provider.
  webServer: { command: "node tests/e2e/serve.mjs", url: `http://localhost:${port}/login`, reuseExistingServer: true, timeout: 120_000 },
});
