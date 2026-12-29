import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { db, emailLink, newEmail, onboard, ownAddress, PASSWORD, signUp } from "./helpers";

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
  await fill(page); await expect(page).toHaveURL(/onboarding/); await expect(page.getByText("Step 1 of 4", { exact: true })).toBeVisible();
  const id = (await (await page.request.get("/api/export")).json()).profiles[0].user_id;
  const { data } = await db().from("user_consents").select("consent_type, granted").eq("user_id", id).order("consent_type");
  expect(data).toEqual([{ consent_type: "marketing", granted: false }, { consent_type: "terms", granted: true }]);
  const again = await (await browser.newContext()).newPage(); await fill(again);
  await expect(again.getByText("You may already have an account with that email. Log in instead.")).toBeVisible(); await expect(again).toHaveURL(/signup/);
});

async function guest(page: Page) {
  await ownAddress(page); await page.goto("/login"); await page.getByRole("link", { name: "Continue as guest" }).click(); await expect(page).toHaveURL(/\/guest/);
  await page.getByRole("button", { name: "Start as a guest" }).click(); await expect(page.getByText("Please confirm your age and accept the terms to continue.")).toBeVisible();
  await page.getByRole("checkbox", { name: /18 or over/ }).check(); await page.getByRole("button", { name: "Start as a guest" }).click();
  await expect(page).toHaveURL(/onboarding/); await expect(page.getByRole("button", { name: "Save and exit" })).toBeHidden(); await onboard(page);
}
const profile = async (page: Page) => (await (await page.request.get("/api/export")).json());
async function keep(page: Page, email: string) {
  await page.getByRole("link", { name: "Create an account to keep it" }).click(); await expect(page).toHaveURL(/save-plan/);
  await page.getByLabel("First name").fill("Saoirse"); await page.getByLabel("Email", { exact: true }).fill(email); await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account and keep my plan" }).click(); await expect(page.getByText("Your plan is saved to your account")).toBeVisible();
}
async function logIn(page: Page, email: string) { await page.goto("/login"); await page.getByLabel("Email", { exact: true }).fill(email); await page.getByLabel("Password").fill(PASSWORD); await page.getByRole("button", { name: "Log in" }).click(); }

test("a guest gets a plan, and keeps it by creating an account", async ({ page, browser }) => {
  await instant(true); await guest(page);
  const before = await profile(page); expect(before.account_email).toBeNull(); expect(JSON.stringify(before)).not.toContain("guest.invalid"); expect(before.workouts.length).toBeGreaterThan(20);
  expect((await page.context().cookies()).filter((c) => c.name.startsWith("sb-")).every((c) => c.expires > Date.now() / 1000 + 50 * 86400)).toBe(true); // Closing the browser does not lose the plan.
  await page.getByRole("button", { name: "Account menu" }).click(); await expect(page.getByText("Guest, no account yet")).toBeVisible(); await expect(page.getByRole("menuitem", { name: "Log out" })).toHaveCount(0); await page.keyboard.press("Escape");
  await page.goto("/api/integrations/garmin/connect"); await expect(page).toHaveURL(/save-plan\?why=account/);
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
  await page.goto("/app/dashboard");
  const email = newEmail(); await keep(page, email); await expect(page.getByText(`log in with ${email} on any device`)).toBeVisible();
  await page.goto("/app/dashboard"); await expect(page.getByText("Hello, Saoirse")).toBeVisible(); await expect(page.getByText("You are a guest")).toHaveCount(0);
  const other = await (await browser.newContext()).newPage(); await logIn(other, email); await expect(other).toHaveURL(/dashboard/);
  const after = await profile(other); expect(after.profiles[0].user_id).toBe(before.profiles[0].user_id); expect(after.workouts.length).toBe(before.workouts.length); expect(after.account_email).toBe(email);
});
test("with email confirmation on, a guest's new address must be confirmed", async ({ page, browser }) => {
  await instant(false); await guest(page);
  const email = newEmail(); await keep(page, email); await expect(page.getByText(`We sent a confirmation link to ${email}`)).toBeVisible();
  await page.goto("/app/dashboard"); await expect(page.getByText("Hello, Saoirse")).toBeVisible(); // Still signed in here.
  const other = await (await browser.newContext()).newPage(); await logIn(other, email); await expect(other.getByText("Please confirm your email first.")).toBeVisible();
  await other.goto(await emailLink(email, /confirm/i)); await expect(other).toHaveURL(/dashboard|onboarding/); await expect(other.getByText("Hello, Saoirse")).toBeVisible();
});
test("a guest can delete the plan without a password", async ({ page }) => {
  await guest(page); const id = (await profile(page)).profiles[0].user_id;
  await page.goto("/login"); await expect(page.getByText("You have a guest plan in this browser")).toBeVisible();
  await page.goto("/app/settings?tab=account"); await page.getByRole("button", { name: "Delete guest plan" }).click();
  const dialog = page.getByRole("dialog"); await expect(dialog.getByLabel("Your password")).toHaveCount(0); await dialog.getByLabel("Type DELETE to confirm").fill("DELETE"); await dialog.getByRole("button", { name: "Delete my plan for good" }).click();
  await expect(page).toHaveURL(/\?deleted=1/); expect((await db().from("profiles").select("user_id").eq("user_id", id)).data).toEqual([]);
});
