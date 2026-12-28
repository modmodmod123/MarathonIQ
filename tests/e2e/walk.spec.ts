import { test } from "@playwright/test";
import { signUp, onboard } from "/home/user/marathon-iq/tests/e2e/helpers";
import fs from "node:fs";
test("walk", async ({ page }) => {
  const errs: string[] = []; page.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0,300))); page.on("pageerror", (e) => errs.push("PE " + e.message.slice(0,300)));
  const email = await signUp(page); 
  page.on("framenavigated", () => {});
  try { await onboard(page); } finally { await page.screenshot({ path: "/tmp/shots/last.png", fullPage: true }); fs.writeFileSync("/tmp/email.txt", email); console.log(errs.join("\n")); }
  await page.context().storageState({ path: "/tmp/state.json" });
  for (const p of ["dashboard","calendar","training-plan","progress","recovery","race-day","profile","fitness"]) { await page.goto("/app/" + p); await page.waitForLoadState("networkidle"); await page.screenshot({ path: `/tmp/shots/${p}.png`, fullPage: true }); }
  console.log(errs.join("\n"));
});
