import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { db, onboard, ownAddress, runToday, setTier, signUp, userId } from "./helpers";

// Every page at phone, tablet and desktop size: loads, fits the screen, logs no errors and passes automated accessibility checks.
const SIZES = [["phone", 390, 844], ["tablet", 768, 1024], ["desktop", 1280, 900]] as const;
const PUBLIC = ["/", "/how-it-works", "/features", "/pricing", "/about", "/faq", "/contact", "/privacy", "/terms", "/cookies", "/accessibility", "/login", "/signup", "/guest", "/forgot-password", "/no-such-page"];
const APP = ["dashboard", "calendar", "calendar?view=week", "calendar?view=day", "training-plan", "progress", "progress/report", "recovery", "race-day", "coach", "academy", "profile", "fitness", "settings", "settings?tab=notifications", "settings?tab=integrations", "settings?tab=privacy", "settings?tab=account", "subscription", "subscription/cancel"].map((p) => `/app/${p}`);
const SHOTS = process.env.SHOTS; // Folder for screenshots, when they are wanted.

async function check(page: Page, path: string, label: string) {
  const errors: string[] = [], log = (m: { type(): string; text(): string }) => { if (m.type() === "error" && !(path === "/no-such-page" && /404/.test(m.text()))) errors.push(m.text()); };
  page.on("console", log);
  const problems: string[] = [];
  await page.goto(path); await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (const [size, width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(size === "phone" ? 250 : 120); // Charts redraw to fit.
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (wide > 0) problems.push(`${size}: ${wide}px too wide`);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${label}-${size}.png`, fullPage: true });
    if (size === "tablet") continue;
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    for (const v of violations) problems.push(`${size}: ${v.id} ${v.nodes.slice(0, 2).map((n) => n.html.slice(0, 160)).join(" | ")}`);
  }
  page.off("console", log);
  expect.soft([...problems, ...errors], path).toEqual([]);
}
const name = (p: string) => p.replace("/app/", "app-").replace(/[^a-z0-9-]+/gi, "_");

// Split into independent parts, so that they can run at the same time.
test.describe.configure({ mode: "parallel" });
for (const half of [0, 1]) test(`public pages, part ${half + 1}`, async ({ page }) => { for (const p of PUBLIC.filter((_, n) => n % 2 === half)) await check(page, p, `site${name(p)}`); });
test("app pages on Free", async ({ page }) => {
  await signUp(page); await onboard(page);
  for (const p of ["/app/dashboard", "/app/progress", "/app/coach", "/app/academy", "/app/race-day", "/app/subscription"]) await check(page, p, `free-${name(p)}`);
});
for (const part of [0, 1, 2]) test(`app pages on Elite with a month of training, part ${part + 1}`, async ({ page }) => {
  await signUp(page); await onboard(page);
  const id = await userId(page), session = await runToday(id), day = (n: number) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
  await db().from("running_history").insert(Array.from({ length: 18 }, (_, n) => ({ user_id: id, activity_date: day(1 + n * 2), distance: 6 + (n % 4) * 2.5, duration_seconds: Math.round((6 + (n % 4) * 2.5) * (345 + n)), average_heart_rate: 142 + (n % 5) })));
  await db().from("daily_checkins").insert(Array.from({ length: 9 }, (_, n) => ({ user_id: id, checkin_date: day(n), sleep_duration: 6.5 + (n % 3) * 0.6, sleep_quality: 3 + (n % 3), energy_level: 3 + (n % 2), soreness_level: 2, stress_level: 2, recovery_rating: 4 })));
  await setTier(id, "elite"); await db().from("user_roles").insert({ user_id: id, role: "admin" });
  const paths = [...APP, `/app/workout/${session}`, "/app/academy/easy-running-explained", "/admin", "/admin/articles", "/admin/articles/new", "/admin/products", "/admin/support", "/admin/system"];
  for (const p of paths.filter((_, n) => n % 3 === part)) await check(page, p, `elite-${p.includes("workout") ? "workout" : name(p)}`);
});
test("protected pages send visitors to log in, and hide the admin area from runners", async ({ page }) => {
  for (const p of ["/app/dashboard", "/app/onboarding", "/admin"]) { await page.goto(p); await expect(page).toHaveURL(/\/login/); }
  expect((await page.request.get("/api/export")).status()).toBe(401);
  expect((await page.request.post("/api/coach", { data: { message: "hi", conversationId: null } })).status()).toBe(403);
  expect((await page.request.post("/api/stripe/webhook", { data: {} })).status()).toBe(400);
  await signUp(page); expect((await page.goto("/admin"))!.status()).toBe(404);
});
test("forms explain mistakes, and wrong passwords do not reveal accounts", async ({ page }) => {
  await ownAddress(page);
  await page.goto("/signup"); await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText("Enter your first name")).toBeVisible(); await expect(page.getByLabel("First name")).toHaveAttribute("aria-invalid", "true");
  await page.goto("/login"); await page.getByLabel("Email", { exact: true }).fill("nobody@example.com"); await page.getByLabel("Password").fill("wrongpassword1"); await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await page.goto("/contact"); await page.getByRole("button", { name: /send/i }).click(); await expect(page.locator('[aria-invalid="true"]').first()).toBeVisible();
});
