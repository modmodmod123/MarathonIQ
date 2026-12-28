import { expect, test } from "@playwright/test";
import { db, onboard, ownAddress, PASSWORD, signUp, userId } from "./helpers";

// Promises in the legal pages that code can break: cookies, outside requests, consent and the right to cancel.
test.describe.configure({ mode: "parallel" });
test("public pages set no cookies, store nothing and contact no other company", async ({ page, context, baseURL }) => {
  const outside: string[] = [], allowed = [new URL(baseURL!).host, new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).host];
  page.on("request", (r) => { const u = new URL(r.url()); if (/^http|^ws/.test(u.protocol) && !allowed.includes(u.host)) outside.push(r.url()); });
  await ownAddress(page);
  for (const p of ["/", "/how-it-works", "/features", "/pricing", "/about", "/faq", "/contact", "/privacy", "/terms", "/cookies", "/accessibility", "/signup", "/login"]) {
    await page.goto(p, { waitUntil: "networkidle" });
    expect(await context.cookies(), p).toEqual([]);
    expect(await page.evaluate(() => localStorage.length + sessionStorage.length), p).toBe(0);
  }
  expect(outside).toEqual([]);
});
test("login cookies are protected, and last only when the runner asks", async ({ page, context }) => {
  const email = await signUp(page), login = async (stay: boolean) => {
    await context.clearCookies(); await page.goto("/login"); await page.getByLabel("Email", { exact: true }).fill(email); await page.getByLabel("Password").fill(PASSWORD);
    if (stay) await page.getByRole("checkbox", { name: /Keep me signed in/ }).check();
    await page.getByRole("button", { name: "Log in" }).click(); await expect(page).toHaveURL(/onboarding/); return context.cookies();
  };
  const short = await login(false); expect(short.length).toBeGreaterThan(0);
  for (const c of short) { expect(c.name).toMatch(/^sb-/); expect(c.httpOnly, c.name).toBe(true); expect(c.expires, c.name).toBe(-1); }
  const long = await login(true), days = (e: number) => (e - Date.now() / 1000) / 86400; expect(long.map((c) => c.name)).toContain("miq_stay");
  for (const c of long) { expect(c.httpOnly, c.name).toBe(true); expect(days(c.expires), c.name).toBeGreaterThan(55); expect(days(c.expires), c.name).toBeLessThanOrEqual(60.1); }
});
test("optional consents start off, and sign-up works with the keyboard alone", async ({ page }) => {
  await ownAddress(page); await page.goto("/signup");
  for (const box of await page.getByRole("checkbox").all()) await expect(box).not.toBeChecked();
  await page.getByLabel("First name").focus(); await page.keyboard.type("Key");
  const focused = () => page.evaluate(() => { const e = document.activeElement as HTMLInputElement; return `${e.labels?.[0]?.innerText ?? e.getAttribute("aria-label") ?? e.innerText}`; });
  const seen: string[] = []; for (let n = 0; n < 16 && !seen.at(-1)?.includes("Create account"); n++) { await page.keyboard.press("Tab"); seen.push(await focused()); if (/18 or over/.test(seen.at(-1)!)) await page.keyboard.press("Space"); }
  for (const part of ["Email", "Password", "Kilometres", "18 or over", "training tips", "Create account"]) expect(seen.join("\n")).toContain(part);
  await expect(page.getByRole("checkbox", { name: /18 or over/ })).toBeChecked();
  await page.keyboard.press("Enter"); await expect(page.getByLabel("Email", { exact: true })).toHaveAttribute("aria-invalid", "true");
});
test("a runner can cancel a new contract online", async ({ page, request }) => {
  const email = await signUp(page); await onboard(page); const id = await userId(page), sub = `sub_c_${id}`;
  await request.post("http://localhost:4010/__subscription", { data: { id: sub, object: "subscription", status: "active" } });
  await db().from("subscriptions").update({ plan_type: "premium", status: "active", billing_period: "month", stripe_customer_id: `cus_c_${id}`, stripe_subscription_id: sub, contract_started_at: new Date().toISOString(), contract_confirmed_at: new Date().toISOString() }).eq("user_id", id);
  await page.goto("/app/subscription"); await page.getByRole("link", { name: "Cancel contract here" }).click();
  await expect(page.getByRole("main")).toContainText("I cancel my contract for Marathon IQ Premium, paid monthly."); await expect(page.getByRole("main")).toContainText(email);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/cancel.png`, fullPage: true });
  await page.getByLabel("Your name").fill(""); await page.getByRole("button", { name: "Confirm cancellation" }).click(); await expect(page.getByText("Enter your name.")).toBeVisible();
  await page.getByLabel("Your name").fill("Aoife Test"); await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Your contract is cancelled" })).toContainText(`emailed a confirmation to ${email}`);
  expect(await (await request.get("http://localhost:4010/cancelled")).json()).toContain(sub);
  await page.goto("/app/subscription"); await expect(page.getByRole("main")).toContainText("we will refund you by");
});
