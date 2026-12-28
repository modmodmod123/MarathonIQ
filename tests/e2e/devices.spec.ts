import { createHmac } from "node:crypto";
import { expect, test } from "@playwright/test";
import { db, onboard, runToday, signUp, userId } from "./helpers";

const FIT = Buffer.from("DgLnUp8AAAAuRklUJT5AAAAAAAUAAQIBAoQCAoQEBIYDBIwABAEAoRCAMnFF0gQAAEEAABQAA/0EhgMBAgUEhgGAMnFFjAAAAAABgTJxRY0sAQAAAYIycUWOWAIAAAGDMnFFj4QDAAABhDJxRZCwBAAAQgAAEgAJ/QSGAgSG/gKEBQECBgECBwSGCASGCQSGEAECAoAycUWAMnFFAAABAHSdLwC6xy0AGEcPAJen0w==", "base64");
test("connects Garmin, receives a run and uses it to fill in the log", async ({ page, request }) => {
  await signUp(page); await onboard(page); const id = await userId(page); await runToday(id);
  await page.goto("/app/settings?tab=integrations");
  const garmin = page.getByRole("listitem").filter({ hasText: "Garmin" }).first(), link = garmin.getByRole("link", { name: "Connect" });
  // Stop at Garmin's door, then come back the way Garmin would send the runner.
  const res = await page.request.get((await link.getAttribute("href"))!, { maxRedirects: 0 }), to = new URL(res.headers().location);
  expect(to.origin + to.pathname).toBe("https://connect.garmin.com/oauth2Confirm"); expect(to.searchParams.get("code_challenge_method")).toBe("S256");
  await page.goto(`/api/integrations/garmin/callback?code=abc&state=${to.searchParams.get("state")}`);
  await expect(garmin.getByText("Connected", { exact: true })).toBeVisible(); await expect(garmin.getByText("Nothing has arrived yet")).toBeVisible();
  const account = `e2e-${id}`; await db().from("integrations").update({ external_account_id: account }).eq("user_id", id);
  const token = createHmac("sha256", Buffer.alloc(32, 7).toString("base64")).update("garmin-webhook").digest("hex").slice(0, 40), at = Math.floor(Date.now() / 1000) - 60;
  const sent = await request.post(`/api/webhooks/garmin/${token}`, { data: { activities: [{ userId: account, activityId: 1, activityType: "RUNNING", startTimeInSeconds: at, startTimeOffsetInSeconds: 0, durationInSeconds: 2700, distanceInMeters: 8210, averageHeartRateInBeatsPerMinute: 148, deviceName: "Forerunner 265" }] } });
  expect(sent.status()).toBe(200);
  await page.goto("/app/progress"); await expect(page.getByText("Garmin Forerunner 265")).toBeVisible(); await expect(page.getByText("Insights derived in part from Garmin device-sourced data.")).toBeVisible();
  await page.goto("/app/dashboard"); await page.getByRole("link", { name: "Start workout" }).click();
  await expect(page.getByText("We have your run for this day (Garmin Forerunner 265).")).toBeVisible();
  await page.getByRole("button", { name: "Mark complete" }).click(); await expect(page.getByLabel("Distance")).toHaveValue("8.2"); await expect(page.getByLabel("Time")).toHaveValue("45:00");
  await page.getByRole("button", { name: "Save result" }).click(); await expect(page.getByRole("heading", { name: "Your result" })).toBeVisible();
  await page.goto("/app/progress"); await expect(page.getByText("entered by you and Garmin Forerunner 265")).toHaveCount(1);
});
test("imports watch files without sending them anywhere", async ({ page }) => {
  await signUp(page); await onboard(page); await page.goto("/app/progress");
  const input = page.getByLabel("Activity files"), sizes: number[] = []; page.on("request", (r) => { if (r.method() === "POST") sizes.push(r.postDataBuffer()?.length ?? 0); });
  await input.setInputFiles([{ name: "run.fit", mimeType: "application/octet-stream", buffer: FIT }, { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x".repeat(5000)) }]);
  await expect(page.getByText("Imported 1 run.")).toBeVisible(); await expect(page.getByText(/^notes\.txt: Choose a FIT/)).toBeVisible(); await expect(page.getByText("imported file")).toBeVisible();
  expect(Math.max(...sizes)).toBeLessThan(1000);
  await input.setInputFiles({ name: "run.fit", mimeType: "application/octet-stream", buffer: FIT }); await expect(page.getByText("Nothing new to import. 1 run already in your history.")).toBeVisible();
  await page.getByText("How to get files from your watch").click(); await expect(page.getByText("Garmin, everything")).toBeVisible();
});
test("keeps files that were chosen before the page finished loading", async ({ page }) => {
  await signUp(page); await onboard(page);
  let release = () => {}; const held = new Promise<void>((r) => (release = r));
  await page.route("**/_next/static/**/*.js", async (r) => { await held; await r.continue(); });
  await page.goto("/app/progress", { waitUntil: "commit" });
  await page.getByLabel("Activity files").setInputFiles({ name: "run.fit", mimeType: "application/octet-stream", buffer: FIT });
  release(); await expect(page.getByText("Imported 1 run.")).toBeVisible();
});
