import { expect, test } from "@playwright/test";
import { db, inDays, onboard, runToday, setTier, signUp, userId } from "./helpers";

// What happens when things go wrong: leaving half-way, slow networks, no network and a failing server.
test.describe.configure({ mode: "parallel" });
test("onboarding continues where the runner left off", async ({ page, browser }) => {
  await signUp(page);
  await expect(page.getByText("Step 2 of 10", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible(); // Nothing filled in, so it stays and explains.
  await page.getByLabel("Date of birth").fill("1990-02-03");
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.getByText("Step 3 of 10", { exact: true })).toBeVisible();
  const later = await browser.newContext({ storageState: await page.context().storageState() }), tab = await later.newPage();
  await tab.goto("/app/dashboard"); await expect(tab).toHaveURL(/onboarding/); await expect(tab.getByText("Step 3 of 10", { exact: true })).toBeVisible();
  await later.close();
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
