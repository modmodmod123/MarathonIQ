import { expect, type Page } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
export const PASSWORD = "marathon2027";
export const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
export const newEmail = () => `runner-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

export async function emailLink(email: string, subject: RegExp) {
  for (let n = 0; n < 40; n++) {
    const list = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    const m = list.messages?.find((x: { Subject: string }) => subject.test(x.Subject));
    if (m) { const { HTML } = await (await fetch(`${MAILPIT}/api/v1/message/${m.ID}`)).json(); return (HTML as string).match(/href="([^"]*\/auth\/confirm[^"]*)"/)![1].replaceAll("&amp;", "&"); }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`No email matching ${subject}`);
}
export async function signUp(page: Page, name = "Aoife") {
  const email = newEmail();
  await page.goto("/signup");
  await page.getByLabel("First name").fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByLabel("Country").selectOption("IE");
  await page.getByRole("checkbox", { name: /18 or over/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/check your (email|inbox)/i).first()).toBeVisible();
  await page.goto(await emailLink(email, /confirm/i));
  await expect(page).toHaveURL(/onboarding/);
  return email;
}
const next = (page: Page) => page.getByRole("button", { name: "Save and continue" }).click();
const step = (page: Page, n: number) => expect(page.getByText(`Step ${n} of 10`, { exact: true })).toBeVisible();
/** Everything after sign-up, through the real forms. */
export async function onboard(page: Page) {
  await step(page, 2);
  await page.getByLabel("Date of birth").fill("1988-04-12");
  await page.getByRole("checkbox", { name: /Use my health information/ }).check();
  await page.getByRole("textbox", { name: /^Weight/ }).fill("64");
  await next(page); await step(page, 3);
  await page.getByRole("radio", { name: /Regular runner/ }).check();
  await page.getByLabel("Runs per week").fill("4");
  await page.getByRole("textbox", { name: "Average weekly distance" }).fill("35");
  await page.getByRole("textbox", { name: "Longest run" }).fill("14");
  await page.getByLabel("10K finish time").fill("52:30");
  await page.getByLabel("10K date").fill(inDays(-60));
  await next(page); await step(page, 4);
  await page.getByRole("textbox", { name: "Resting heart rate", exact: true }).fill("54");
  await next(page); await step(page, 5);
  await page.getByRole("textbox", { name: "Typical sleep" }).fill("7.5");
  await page.getByRole("radio", { name: "None" }).check();
  await next(page); await step(page, 6);
  for (const d of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) await page.getByText(d, { exact: true }).click();
  await page.getByLabel("Long-run day").selectOption({ label: "Sunday" });
  await page.getByLabel("Time for a normal session").fill("75");
  await page.getByLabel("Time for the long run").fill("210");
  await next(page); await step(page, 7);
  await page.getByRole("textbox", { name: "Marathon" }).fill("Cork City Marathon");
  await page.getByLabel("Race date").fill(inDays(112));
  await page.getByLabel("Programme length").selectOption("16");
  await page.getByRole("radio", { name: "Finish comfortably" }).check();
  await next(page); await step(page, 8);
  await page.getByRole("button", { name: "Continue" }).click(); await step(page, 9);
  await page.getByRole("button", { name: "This is right" }).click(); await step(page, 10);
  await page.getByRole("button", { name: "Build my plan" }).click();
  await expect(page).toHaveURL(/dashboard/, { timeout: 40_000 });
}
