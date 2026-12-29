import { expect, test } from "@playwright/test";
import { db, inDays, onboard, runToday, setTier, setUp, signUp, step, userId } from "./helpers";

// What happens when things go wrong: leaving half-way, slow networks, no network and a failing server.
test.describe.configure({ mode: "parallel" });
test("onboarding continues where the runner left off", async ({ page, browser }) => {
  await signUp(page);
  await step(page, 1);
  const go = page.getByRole("button", { name: "Continue", exact: true });
  await go.click(); await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible(); // Nothing filled in, so it stays and explains.
  await page.getByRole("combobox", { name: "Marathon" }).fill("Cork City Marathon"); await page.getByLabel("Race date").fill(inDays(60)); await page.getByRole("radio", { name: "Finish comfortably" }).check();
  await go.click(); await step(page, 2);
  const later = await browser.newContext({ storageState: await page.context().storageState() }), tab = await later.newPage();
  await tab.goto("/app/dashboard"); await expect(tab).toHaveURL(/onboarding/); await step(tab, 2);
  // An older link to a step that no longer exists opens the right screen too.
  await tab.goto("/app/onboarding?step=9"); await step(tab, 2);
  await later.close();
});
test("a race that is too soon is explained, and fixing it keeps every other answer", async ({ page }) => {
  await signUp(page); const go = page.getByRole("button", { name: "Continue", exact: true }), build = page.getByRole("button", { name: "Build my plan" });
  // A known race fills in its town. Typing another race over it must not keep that town.
  await page.getByRole("combobox", { name: "Marathon" }).fill("Berlin"); await page.getByRole("option").first().click();
  await page.getByRole("combobox", { name: "Marathon" }).fill("Village Marathon");
  await page.getByLabel("Race date").fill(inDays(60)); await page.getByRole("radio", { name: "Hit a target time" }).check(); await page.getByLabel("Target finish time").fill("4:10:00"); await go.click();
  await step(page, 2); await page.getByRole("radio", { name: /New to running/ }).check(); await go.click();
  await step(page, 3); await page.getByText("Sun", { exact: true }).click(); await expect(page.getByLabel("Long-run day")).toHaveValue("5"); await go.click();
  await step(page, 4); await build.click(); await expect(page.getByText("Enter your date of birth.")).toBeVisible();
  await page.getByLabel("Date of birth").fill("1990-02-03");
  await page.getByRole("checkbox", { name: /use my health information/ }).check(); await build.click(); await expect(page.getByText("Choose the option that fits today.")).toBeVisible();
  await page.getByRole("radio", { name: /It affects my running/ }).check(); await expect(page.getByText("Please have this assessed first")).toBeVisible(); await build.click();
  await expect(page.getByText("We can't build this plan yet")).toBeVisible(); await expect(page.getByText(/at least 12/)).toBeVisible();
  await page.getByRole("button", { name: "Change my answers" }).click(); await step(page, 1); await expect(page.getByLabel("Target finish time")).toHaveValue("4:10:00");
  await page.getByLabel("Race date").fill(inDays(200)); await go.click();
  await step(page, 4); await expect(page.getByLabel("Date of birth")).toHaveValue("1990-02-03"); await expect(page.getByRole("radio", { name: /It affects my running/ })).toBeChecked();
  await build.click(); await expect(page).toHaveURL(/dashboard/, { timeout: 40_000 });
  // The warning that used to sit on the review screen now opens the dashboard.
  await expect(page.getByText(/You reported a limitation/)).toBeVisible();
  const id = await userId(page), goal = (await db().from("marathon_goals").select("race_name, race_location, race_place_id, course_terrain, programme_duration").eq("user_id", id).single()).data;
  expect(goal).toEqual({ race_name: "Village Marathon", race_location: null, race_place_id: null, course_terrain: null, programme_duration: 52 });
  const plan = (await db().from("training_plans").select("start_date").eq("user_id", id).single()).data!; expect(plan.start_date <= inDays(8)).toBe(true); // Training starts now, not months from now.
});
test("the dashboard offers what setup left out", async ({ page }) => {
  await signUp(page); await setUp(page);
  await page.getByRole("link", { name: "A race result from the last 12 months" }).click(); const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Average weekly distance", { exact: true })).toHaveValue("35");
  await dialog.getByLabel("10K finish time").fill("52:30"); await dialog.getByLabel("10K date").fill(inDays(-60)); await dialog.getByRole("button", { name: "Save changes" }).click(); await expect(dialog).toBeHidden();
  await page.goto("/app/dashboard"); await expect(page.getByRole("heading", { name: "Make your plan fit you better" })).toBeVisible(); await expect(page.getByRole("link", { name: "A race result from the last 12 months" })).toBeHidden();
});
test("slow, broken and missing connections keep the runner's work", async ({ page }) => {
  await signUp(page); await onboard(page);
  const id = await userId(page), session = await runToday(id); await setTier(id, "elite");
  await db().from("user_consents").upsert({ user_id: id, consent_type: "ai_coach", granted: true, consent_version: "test" }, { onConflict: "user_id,consent_type" });

  await page.goto(`/app/workout/${session}`); await page.getByRole("button", { name: "Mark complete" }).click();
  const dialog = page.getByRole("dialog"), save = dialog.getByRole("button", { name: "Save result" });
  await dialog.getByLabel("Distance").fill("7.7"); await dialog.getByLabel("Time").fill("45:00");
  // No network: an error, and the form keeps its values.
  await page.context().setOffline(true); await save.click();
  await expect(dialog.getByRole("alert").or(page.locator("[data-sonner-toast]")).first()).toBeVisible();
  await expect(dialog.getByLabel("Distance")).toHaveValue("7.7");
  // Slow network: the button shows that it is working and cannot be pressed twice.
  await page.context().setOffline(false);
  await page.route("**/app/workout/**", async (r) => { await new Promise((x) => setTimeout(x, 1200)); await r.continue(); });
  await save.click(); await expect(dialog.locator("button[type=submit]")).toBeDisabled(); await expect(dialog).toBeHidden();
  await page.unrouteAll({ behavior: "wait" }); // Lets delayed requests finish first.
  expect((await db().from("workout_results").select("actual_distance").eq("user_id", id)).data).toEqual([{ actual_distance: 7.7 }]);

  // The coach: a failing server and an unusable answer both give the question back.
  await page.goto("/app/coach"); const box = page.getByLabel("Your question");
  await page.route("**/api/coach", (r) => r.fulfill({ status: 500, body: "oops" }));
  await box.fill("How far is far?"); await box.press("Enter"); await expect(page.getByRole("main").getByRole("alert")).toContainText("Please try again"); await expect(box).toHaveValue("How far is far?");
  await page.unroute("**/api/coach");
  await box.fill("broken"); await box.press("Enter"); await expect(page.getByRole("main").getByRole("alert")).toContainText("did not pass our checks");
  await box.fill("Is my goal still right for me?"); await box.press("Enter"); await expect(page.getByRole("link", { name: "Review my marathon goal" })).toBeVisible();
});
test("the training report is for Elite and downloads as a spreadsheet", async ({ page }) => {
  await signUp(page); await onboard(page);
  const id = await userId(page);
  await db().from("running_history").insert([1, 3, 5, 31].map((n) => ({ user_id: id, activity_date: inDays(-n), distance: 10, duration_seconds: 3600, notes: "private note" })));
  await page.goto("/app/progress/report"); await expect(page.getByText("The training report is part of Elite")).toBeVisible();
  expect((await page.request.get("/api/report")).status()).toBe(402);
  await setTier(id, "elite"); await page.reload();
  await expect(page.getByRole("row", { name: /^Distance/ })).toContainText("30 km"); await expect(page.getByRole("row", { name: /^Distance/ })).toContainText("10 km");
  const csv = await (await page.request.get("/api/report")).text(); expect(csv.split("\r\n")).toHaveLength(5); expect(csv).not.toContain("private note");
});
test("a sign-up visit is counted without saying who it was", async ({ page }) => {
  const count = async () => (await db().from("analytics_events").select("id", { count: "exact", head: true }).eq("event", "signup_viewed").is("user_id", null)).count ?? 0;
  const before = await count(); await page.setExtraHTTPHeaders({ "x-forwarded-for": `172.16.${Math.floor(Math.random() * 250)}.9` });
  await page.goto("/signup"); await expect.poll(count).toBeGreaterThan(before);
});
