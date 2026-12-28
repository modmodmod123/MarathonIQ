import { defineConfig } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3000);
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 2,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${port}`,
    // Set CHROMIUM_PATH to use a browser that is already installed.
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {},
    actionTimeout: 10_000, screenshot: "only-on-failure", trace: "retain-on-failure" },
  // Uses a running server when there is one, otherwise starts the production build with stand-ins for Stripe and the AI provider.
  webServer: { command: "node tests/e2e/serve.mjs", url: `http://localhost:${port}/login`, reuseExistingServer: true, timeout: 120_000 },
});
