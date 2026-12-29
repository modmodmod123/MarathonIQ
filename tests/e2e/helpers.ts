import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";

const MAILPIT = process.env.MAILPIT_URL ?? "http://127.0.0.1:54324";
export const PASSWORD = "marathon2027";
export const inDays = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
export const newEmail = () => `runner-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;

/** Service access to the local database, to set up things a test cannot wait for, such as the date of a session. */
export function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (!/127\.0\.0\.1|localhost/.test(url)) throw new Error("End-to-end tests only run against a local Supabase.");
  return createClient(url, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
}
export async function userId(page: Page) {
  const out = await (await page.request.get("/api/export")).json();
  return out.profiles[0].user_id as string;
}
/** Makes the first upcoming run today's session. */
export async function runToday(id: string) {
  const today = inDays(0), { data } = await db().from("workouts").select("id").eq("user_id", id).gte("scheduled_date", today).in("workout_type", ["easy", "tempo", "threshold", "long", "marathon_pace"]).order("scheduled_date").limit(1).single();
  await db().from("workouts").delete().eq("user_id", id).eq("scheduled_date", today).neq("id", data!.id);
  await db().from("workouts").update({ scheduled_date: today }).eq("id", data!.id);
  return data!.id as string;
}
export async function setTier(id: string, tier: string) { await db().from("subscriptions").update({ plan_type: tier, status: tier === "free" ? "none" : "active" }).eq("user_id", id); }
/** Each test browser gets its own address, so the sign-up limit per address does not affect other tests. */
export const ownAddress = (page: Page) => page.setExtraHTTPHeaders({ "x-forwarded-for": `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join(".")}` });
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
  await ownAddress(page);
  await page.goto("/signup");
  await page.getByLabel("First name").fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("checkbox", { name: /18 or over/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(/check your (email|inbox)/i).first()).toBeVisible();
  await page.goto(await emailLink(email, /confirm/i));
  await expect(page).toHaveURL(/onboarding/);
  return email;
}
export const step = (page: Page, n: number) => expect(page.getByText(`Step ${n} of 4`, { exact: true })).toBeVisible();
const next = (page: Page) => page.getByRole("button", { name: "Continue", exact: true }).click();
/** The four setup screens, through the real forms. */
export async function setUp(page: Page, race = 112) {
  await step(page, 1);
  await page.getByRole("combobox", { name: "Marathon" }).fill("Cork City Marathon");
  await page.getByLabel("Race date").fill(inDays(race));
  await page.getByRole("radio", { name: "Finish comfortably" }).check();
  await next(page); await step(page, 2);
  await page.getByRole("radio", { name: /Regular runner/ }).check();
  await page.getByLabel("How far do you run in a normal week?").fill("35");
  await page.getByLabel("Longest run in the last 8 weeks").fill("14");
  await next(page); await step(page, 3);
  for (const d of ["Mon", "Wed", "Fri"]) await page.getByText(d, { exact: true }).click(); // The other four start selected.
  await page.getByRole("radio", { name: "75 min" }).check();
  await next(page); await step(page, 4);
  await page.getByLabel("Date of birth").fill("1988-04-12");
  await page.getByRole("checkbox", { name: /use my health information/ }).check();
  await page.getByRole("radio", { name: "None" }).check();
  await page.getByRole("button", { name: "Build my plan" }).click();
  await expect(page).toHaveURL(/dashboard/, { timeout: 40_000 });
}
/** Setup, then the details that setup leaves for the profile. */
export async function onboard(page: Page) {
  await setUp(page);
  await page.goto("/app/profile?tab=background"); const dialog = page.getByRole("dialog");
  await dialog.getByLabel("10K finish time").fill("52:30"); await dialog.getByLabel("10K date").fill(inDays(-60));
  await dialog.getByRole("button", { name: "Save changes" }).click(); await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Update my plan" }).click(); await expect(page.getByRole("button", { name: "Update my plan" })).toBeHidden({ timeout: 40_000 });
  await page.goto("/app/dashboard");
}
