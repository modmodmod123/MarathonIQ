import { readFileSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import Stripe from "stripe";
import { db, onboard, PASSWORD, runToday, signUp, userId } from "./helpers";

// One runner's whole story, in order. Each step depends on the one before.
test.describe.configure({ mode: "serial" });
let page: Page, id: string, email: string, session: string;
const problems: string[] = [];
test.beforeAll(async ({ browser }) => {
  page = await (await browser.newContext()).newPage(); // The accessibility checker needs a page with its own context.
  page.on("console", (m) => { if (m.type() === "error" && !page.url().includes(":4010")) problems.push(`${page.url()} ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`${page.url()} ${e.message}`));
});
test.afterAll(async () => { await db().from("plan_products").update({ stripe_price_month: null }).eq("tier", "premium"); await page.context().close(); });
const main = () => page.getByRole("main");

test("1. signs up and confirms the email address", async () => { email = await signUp(page); });
test("2 and 3. completes onboarding and gets a plan", async () => { await onboard(page); id = await userId(page); });
test("4. sees the dashboard", async () => {
  await expect(main()).toContainText("Cork City Marathon");
  await expect(main()).toContainText(/112 days|days/);
});
test("5. opens a workout from the calendar", async () => {
  session = await runToday(id);
  await page.goto("/app/calendar");
  await main().locator(`a[href="/app/workout/${session}"]`).first().click();
  await expect(page).toHaveURL(new RegExp(session));
  await expect(main()).toContainText("Warm-up"); await expect(main()).toContainText("Cool-down");
});
test("6. completes the workout, with a mistake on the way", async () => {
  await page.getByRole("button", { name: "Mark complete" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Distance").fill("");
  await dialog.getByRole("button", { name: "Save result" }).click();
  await expect(dialog.getByText("Enter the distance you ran.")).toBeVisible();
  await dialog.getByLabel("Distance").fill("8.2"); await dialog.getByLabel("Time").fill("47:10");
  await dialog.getByText("4", { exact: true }).click();
  await dialog.getByRole("button", { name: "Save result" }).click();
  await expect(dialog).toBeHidden(); await expect(main()).toContainText("8.2 km");
  await page.reload(); await expect(main()).toContainText("8.2 km");
});
test("7. submits a recovery check-in", async () => {
  await page.goto("/app/recovery");
  await main().getByLabel("Hours of sleep").fill("7.5");
  for (const g of await main().locator("form fieldset").filter({ has: page.locator('input[type="radio"][value="4"], input[aria-label^="4"]') }).all()) await g.getByText("4", { exact: true }).first().click();
  await main().getByRole("button", { name: /save|update/i }).first().click();
  await expect(page.getByText("Check-in saved.")).toBeVisible();
  await page.goto("/app/dashboard"); await expect(main()).toContainText("Moderate readiness");
});
test("8. views progress", async () => { await page.goto("/app/progress"); await expect(main()).toContainText("8.2 km"); });
test("9. upgrades, and only the signed webhook unlocks access", async ({ request }) => {
  await db().from("plan_products").update({ stripe_price_month: "price_e2e" }).eq("tier", "premium");
  await page.goto("/app/coach"); await expect(main()).toContainText("Premium");
  await page.goto("/app/subscription");
  await page.getByRole("button", { name: "Choose Premium" }).click();
  // The order summary shows the price and terms, and needs a clear request to start now.
  const order = page.getByRole("dialog"); await expect(order).toContainText("€9.99 every month until you stop it"); await expect(order).toContainText("Cancel within 14 days for a full refund");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/order.png` });
  await order.getByRole("button", { name: "Continue to payment" }).click(); await expect(order.getByRole("alert")).toContainText("Tick this box");
  await order.getByRole("checkbox").check(); await order.getByRole("button", { name: "Continue to payment" }).click();
  await expect(page.getByRole("heading", { name: "Stripe stand-in: pay" })).toBeVisible();
  // Coming back claiming success is not enough.
  await page.goto("/app/subscription?checkout=done"); await expect(page.getByText("Confirming your payment")).toBeVisible();
  const { data } = await db().from("subscriptions").select("stripe_customer_id").eq("user_id", id).single();
  const object = { id: `sub_${id}`, object: "subscription", customer: data!.stripe_customer_id, status: "active", cancel_at_period_end: false, cancel_at: null, items: { data: [{ price: { id: "price_e2e" }, current_period_end: Math.floor(Date.now() / 1000) + 2_592_000 }] } };
  await request.post("http://localhost:4010/__subscription", { data: object });
  const body = JSON.stringify({ id: `evt_${id}`, object: "event", type: "customer.subscription.created", created: Math.floor(Date.now() / 1000), data: { object } });
  const signature = new Stripe("sk_test_x").webhooks.generateTestHeaderString({ payload: body, secret: "whsec_e2e" });
  expect((await request.post("/api/stripe/webhook", { data: body, headers: { "stripe-signature": signature, "content-type": "application/json" } })).status()).toBe(200);
  await expect(main().getByText("Your current plan")).toBeVisible();
  await expect(page.getByText("Confirming your payment")).toBeHidden({ timeout: 25_000 });
  await page.getByRole("button", { name: "Change plan or stop renewal" }).first().click();
  await expect(page.getByRole("heading", { name: "Stripe stand-in: portal" })).toBeVisible();
});
test("10. asks the coach, and approves a change", async () => {
  await page.goto("/app/coach");
  await page.getByRole("button", { name: "I agree, turn on the coach" }).click();
  const box = page.getByLabel("Your question");
  await box.fill("Why are easy runs easy?"); await box.press("Enter");
  await expect(main()).toContainText("Easy runs build endurance");
  await box.fill("I had chest pain today"); await box.press("Enter");
  await expect(main()).toContainText("Please stop training and get medical help");
  await box.fill("Can you shorten my next run?"); await box.press("Enter");
  await expect(main()).toContainText("Shorten your next run");
  const count = async () => (await db().from("workouts").select("id", { count: "exact", head: true }).eq("user_id", id).eq("adjusted", true)).count;
  expect(await count()).toBe(0);
  await page.getByRole("button", { name: "Apply to my plan" }).click();
  await expect(page.getByText("Your plan has been updated.").first()).toBeVisible();
  expect(await count()).toBe(1);
  await page.reload(); await expect(main()).toContainText("Can you shorten my next run?");
  // Saved conversations fit a phone screen.
  const size = page.viewportSize()!; await page.setViewportSize({ width: 360, height: 780 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0); await page.setViewportSize(size);
  await page.getByRole("link", { name: "New conversation" }).click(); await expect(main()).toContainText("Ask about a session");
  // A second new conversation, started right after a saved one.
  await box.fill("One more question"); await box.press("Enter"); await expect(main()).toContainText("Easy runs build endurance");
  await page.getByRole("link", { name: "New conversation" }).click(); await expect(main()).toContainText("Ask about a session");
});
test("moves a session to another day", async () => {
  const { data } = await db().from("workouts").select("id, scheduled_date").eq("user_id", id).eq("workout_type", "easy").eq("completion_status", "planned").gt("scheduled_date", new Date().toISOString().slice(0, 10)).order("scheduled_date").limit(1).single();
  await page.goto(`/app/workout/${data!.id}`);
  await page.getByRole("button", { name: "Reschedule" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("radio").first().check({ force: true });
  await dialog.getByRole("button", { name: "Move session" }).click(); await expect(dialog).toBeHidden();
  const after = await db().from("workouts").select("scheduled_date").eq("id", data!.id).single(); expect(after.data!.scheduled_date).not.toBe(data!.scheduled_date);
});
test("saves a race-day plan", async () => {
  await page.goto("/app/race-day");
  await main().getByLabel("Finish time to plan around").fill("4:15:00");
  await expect(page.getByLabel("Estimated split times")).toContainText("4:15:00");
  await page.getByRole("button", { name: "Save race plan" }).click(); await expect(page.getByText("Race-day plan saved.")).toBeVisible();
  await page.reload(); await expect(main().getByLabel("Finish time to plan around")).toHaveValue("4:15:00");
});
test("prepares for a race on the other side of the world", async () => {
  await page.goto("/app/race-day"); await main().getByRole("link", { name: "Add race details" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox", { name: "Marathon" }).fill("Queenstown Marathon");
  await dialog.getByRole("combobox", { name: "Town or city" }).fill("Queenstown, New Zealand");
  await dialog.getByRole("option", { name: /Queenstown, New Zealand/ }).click();
  await expect(dialog.getByText("We know the usual weather")).toBeVisible();
  await dialog.getByRole("radio", { name: "Hilly" }).check(); await dialog.getByLabel("Start time").fill("08:20");
  await dialog.getByRole("button", { name: "Save changes" }).click(); await expect(dialog).toBeHidden();
  await page.goto("/app/race-day");
  await expect(main()).toContainText("What to expect at Queenstown Marathon"); await expect(main()).toContainText("Time difference"); await expect(main()).toContainText("Race day, 08:20 local time");
  // The course file stays on the device. Only its heights are saved.
  const gpx = `<gpx version="1.1">${Array.from({ length: 845 }, (_, n) => `<trkpt lat="${(-45 + n / 20 / 111.195).toFixed(7)}" lon="168.7"><ele>${(330 + 60 * Math.sin(n / 60)).toFixed(1)}</ele></trkpt>`).join("")}</gpx>`;
  await main().locator('input[type="file"]').setInputFiles({ name: "course.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from("not a course") });
  await expect(main().getByText(/Choose a GPX file/)).toBeVisible();
  await main().locator('input[type="file"]').setInputFiles({ name: "course.gpx", mimeType: "application/gpx+xml", buffer: Buffer.from(gpx) });
  await expect(page.getByText("Course saved. Your splits now follow the hills.")).toBeVisible();
  await expect(main().getByLabel("Estimated split times")).toContainText("Up or down");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => v.id)).toEqual([]);
  const { data } = await db().from("marathon_goals").select("race_place_id, course_profile").eq("user_id", id).eq("is_active", true).single();
  expect(data!.race_place_id).toBeTruthy(); expect(Object.keys(data!.course_profile).sort()).toEqual(["down", "heights", "up"]);
  // Rebuilding the plan puts the race into the training.
  await page.goto("/app/training-plan"); await page.getByRole("button", { name: /update my plan/i }).first().click();
  await expect(main()).toContainText("Built for your race", { timeout: 20_000 });
});
test("11. changes the profile and units", async () => {
  await page.goto("/app/settings");
  await page.getByText("Miles", { exact: true }).click(); await page.getByRole("button", { name: "Save units and time zone" }).click();
  await expect(page.getByText("Saved.").first()).toBeVisible();
  await page.goto("/app/dashboard"); await expect(main()).toContainText(/\d mi\b/); await expect(main()).not.toContainText(/\d km\b/);
  await page.goto("/app/profile?tab=personal");
  await page.getByLabel("First name").fill("Niamh"); await page.getByRole("button", { name: /^Save/ }).first().click();
  await page.waitForTimeout(500);
  await expect.poll(async () => (await db().from("profiles").select("first_name").eq("user_id", id).single()).data!.first_name).toBe("Niamh");
});
test("12. exports everything, then deletes the account", async ({ request }) => {
  await page.goto("/app/settings?tab=privacy");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: /download|export/i }).first().click()]);
  const out = JSON.parse(readFileSync((await download.path())!, "utf8"));
  expect(out.account_email).toBe(email); expect(out.workout_results).toHaveLength(1); expect(JSON.stringify(out)).not.toMatch(/access_token/);
  await page.goto("/app/settings?tab=account"); await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Your password").fill("wrong-password1"); await dialog.getByLabel("Type DELETE to confirm").fill("DELETE");
  await dialog.getByRole("button", { name: "Delete my account for good" }).click(); await expect(dialog.getByText("That password is not correct.")).toBeVisible();
  await dialog.getByLabel("Your password").fill(PASSWORD); await dialog.getByRole("button", { name: "Delete my account for good" }).click();
  await expect(page).toHaveURL(/\?deleted=1/);
  expect(await (await request.get("http://localhost:4010/cancelled")).json()).toContain(`sub_${id}`);
  expect((await db().from("workouts").select("id").eq("user_id", id)).data).toEqual([]);
  // Leaving in the first 14 days is a cancellation, so the refund owed outlives the account.
  expect((await db().from("contract_cancellations").select("user_id, name, refunded_at").eq("stripe_subscription_id", `sub_${id}`).single()).data).toEqual({ user_id: null, name: "Niamh", refunded_at: null });
  await page.goto("/app/dashboard"); await expect(page).toHaveURL(/login/);
});
test("no browser errors along the way", () => expect(problems).toEqual([]));
