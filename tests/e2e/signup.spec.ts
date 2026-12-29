import { expect, test } from "@playwright/test";
import { db, newEmail, ownAddress, PASSWORD, signUp } from "./helpers";

test.describe.configure({ mode: "serial" }); // They share one switch.
const instant = (enabled: boolean) => db().from("feature_flags").update({ enabled }).eq("key", "instant_signup");
test.afterAll(async () => { await instant(false); });

test("a used link explains itself, and links that end on the home page still work", async ({ page, browser }) => {
  await signUp(page);
  const other = await (await browser.newContext()).newPage();
  await other.goto("/?error=access_denied&error_code=otp_expired"); await expect(other).toHaveURL(/\/login\?expired=1/); await expect(other.getByText("Each link works once.")).toBeVisible();
  await other.goto("/?code=not-a-real-code"); await expect(other).toHaveURL(/\/login\?expired=1/);
});
test("instant sign-up starts straight away, and refuses an address that is taken", async ({ page, browser }) => {
  await instant(true);
  const email = newEmail(), fill = async (p: typeof page) => {
    await ownAddress(p); await p.goto("/signup"); await p.getByLabel("First name").fill("Aoife"); await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password").fill(PASSWORD);
    await p.getByRole("checkbox", { name: /18 or over/ }).check(); await p.getByRole("button", { name: "Create account" }).click();
  };
  await fill(page); await expect(page).toHaveURL(/onboarding/); await expect(page.getByText("Step 2 of 10", { exact: true })).toBeVisible();
  const id = (await (await page.request.get("/api/export")).json()).profiles[0].user_id;
  const { data } = await db().from("user_consents").select("consent_type, granted").eq("user_id", id).order("consent_type");
  expect(data).toEqual([{ consent_type: "marketing", granted: false }, { consent_type: "terms", granted: true }]);
  const again = await (await browser.newContext()).newPage(); await fill(again);
  await expect(again.getByText("You may already have an account with that email. Log in instead.")).toBeVisible(); await expect(again).toHaveURL(/signup/);
});
