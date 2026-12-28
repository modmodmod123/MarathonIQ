import type { Server } from "node:http";
import { NextRequest } from "next/server";
import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as cron } from "@/app/api/cron/daily/route";
import { POST as webhook } from "@/app/api/stripe/webhook/route";
import { ask, buildContext, coachUsage, logCoach, propose } from "@/lib/coach/service";
import { cancelForDeletion, customerFor } from "@/lib/integrations/stripe";
import { canSell, cancelContract, latestCancellation, retryContracts } from "@/lib/services/contracts";
import { must } from "@/lib/services/profile";
import { createPlan, loadPlan, type Ctx } from "@/lib/services/training";
import { admin } from "@/lib/supabase/admin";
import { allowed } from "@/lib/telemetry";
import { startStubs } from "../e2e/stubs.mjs";
import { cleanUp, newRunner, onboarded, reload, TODAY } from "./helpers";

let stub: Server, c: Ctx;
beforeAll(async () => {
  stub = startStubs(4011);
  await must(admin().from("plan_products").update({ stripe_price_month: "price_pm", stripe_price_year: "price_py" }).eq("tier", "premium"));
  await must(admin().from("plan_products").update({ stripe_price_month: "price_em" }).eq("tier", "elite"));
  c = await onboarded("premium"); await createPlan(c);
});
afterAll(async () => { stub.close(); await must(admin().from("plan_products").update({ stripe_price_month: null, stripe_price_year: null }).neq("tier", "free")); await cleanUp(); });

const crypto = new Stripe("sk_test_x").webhooks;
const post = (body: string, signature: string) => webhook(new NextRequest("http://localhost:3000/api/stripe/webhook", { method: "POST", body, headers: { "stripe-signature": signature } }));
const send = (event: object, secret = "whsec_test") => { const body = JSON.stringify(event); return post(body, crypto.generateTestHeaderString({ payload: body, secret })); };
let n = 0;
/** Sets what Stripe holds, then delivers an event about it. */
async function subscription(id: string, customer: string, status: string, price = "price_pm", type = "updated", eventId = `evt_${Date.now()}_${n++}`) {
  const object = { id, object: "subscription", customer, status, cancel_at_period_end: false, cancel_at: null, items: { data: [{ price: { id: price }, current_period_end: Math.floor(Date.now() / 1000) + 30 * 86400 }] } };
  await fetch("http://localhost:4011/__subscription", { method: "POST", body: JSON.stringify(object) });
  return send({ id: eventId, object: "event", type: `customer.subscription.${type}`, created: Math.floor(Date.now() / 1000), data: { object } });
}
const tier = async (x: Ctx) => must(x.db.rpc("current_tier", { p_user: x.user.id }));

/** Text of the latest email to an address whose subject matches. */
async function mail(to: string, subject: string) {
  const list = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json(), found = list.messages.filter((x: { Subject: string }) => x.Subject.includes(subject));
  return { count: found.length as number, text: found.length ? ((await (await fetch(`http://127.0.0.1:54324/api/v1/message/${found[0].ID}`)).json()) as { Text: string; Attachments: { FileName: string }[] }) : null };
}
describe("paid contracts", () => {
  it("confirms a new contract by email once, and again after a change of plan", async () => {
    const x = await newRunner(), customer = await customerFor(x.user), id = `sub_${customer}`;
    await subscription(id, customer, "active", "price_pm", "created"); await subscription(id, customer, "active");
    const first = await mail(x.user.email, "Your contract: Marathon IQ Premium"); expect(first.count).toBe(1);
    for (const part of ["€9.99 a month", "within 14 days", "Test Business (not real)", "/app/subscription/cancel"]) expect(first.text!.Text).toContain(part);
    expect(first.text!.Attachments[0].FileName).toBe("marathon-iq-terms.txt");
    await subscription(id, customer, "active", "price_em"); expect((await mail(x.user.email, "Your contract: Marathon IQ Elite")).count).toBe(1);
  });
  it("records a cancellation, stops billing, sends one acknowledgement and tracks the refund", async () => {
    const x = await newRunner(), customer = await customerFor(x.user), id = `sub_${customer}`;
    expect(await cancelContract(x.user, "Test Runner")).toBeNull(); // Nothing bought yet.
    await subscription(id, customer, "active");
    const c1 = await cancelContract(x.user, "Test Runner"), c2 = await cancelContract(x.user, "Again");
    expect(c1!.billing_stopped_at).not.toBeNull(); expect(c1!.acknowledged_at).not.toBeNull(); expect(c2!.id).toBe(c1!.id); expect(c2!.name).toBe("Test Runner");
    expect(await (await fetch("http://localhost:4011/cancelled")).json()).toContain(id);
    const m = await mail(x.user.email, "We have received your cancellation"); expect(m.count).toBe(1);
    for (const part of ["I cancel my contract for Marathon IQ Premium, paid monthly.", "Name: Test Runner", "Sent on:", c1!.id]) expect(m.text!.Text).toContain(part);
    await send({ id: `evt_r_${customer}`, object: "event", type: "charge.refunded", created: Math.floor(Date.now() / 1000), data: { object: { id: "ch_1", object: "charge", customer, refunded: true } } });
    expect((await latestCancellation(x.user.id))!.refunded_at).not.toBeNull();
  });
  it("closes the 14-day right after the grace days, and never loses a cancellation when a later step fails", async () => {
    const x = await newRunner(), customer = await customerFor(x.user), id = `sub_${customer}`, started = (days: number) => must(admin().from("subscriptions").update({ contract_started_at: new Date(Date.now() - days * 864e5).toISOString() }).eq("user_id", x.user.id));
    await subscription(id, customer, "active");
    await started(19); expect(await cancelContract(x.user, "Late")).toBeNull();
    await started(14); await must(admin().from("subscriptions").update({ stripe_subscription_id: `missing_${id}` }).eq("user_id", x.user.id)); // Stripe answers with an error.
    const c = await cancelContract(x.user, "In time"); expect(c!.billing_stopped_at).toBeNull(); expect(c!.acknowledged_at).not.toBeNull();
    await must(admin().from("contract_cancellations").update({ stripe_subscription_id: id }).eq("id", c!.id));
    await retryContracts(); expect((await latestCancellation(x.user.id))!.billing_stopped_at).not.toBeNull();
  });
  it("only sells when the business details, email and payments are ready", async () => {
    expect(await canSell()).toBe(true);
    const from = process.env.SMTP_URL; delete process.env.SMTP_URL; vi.resetModules();
    expect(await (await import("@/lib/services/contracts")).canSell()).toBe(false); process.env.SMTP_URL = from;
  });
  it("keeps a record of every consent change", async () => {
    const x = await newRunner(), set = (granted: boolean) => must(x.db.from("user_consents").upsert({ user_id: x.user.id, consent_type: "health_data", granted, consent_version: "t" }, { onConflict: "user_id,consent_type" }));
    await set(true); await set(true); await set(false);
    const log = await must(admin().from("consent_log").select("granted").eq("user_id", x.user.id).eq("consent_type", "health_data").order("created_at")); expect(log.map((r) => r.granted)).toEqual([true, false]);
  });
  it("stores no IP or email address in the rate limits", async () => {
    await allowed("login:203.0.113.9:someone@example.com", 5, 60);
    expect(JSON.stringify(await must(admin().from("rate_limits").select("key")))).not.toMatch(/203\.0\.113|@/);
  });
});

describe("Stripe webhooks", () => {
  it("rejects missing, wrong and altered signatures", async () => {
    const x = await newRunner(), customer = await customerFor(x.user);
    const event = { id: "evt_fake", object: "event", type: "customer.subscription.created", created: 1, data: { object: { id: "sub_fake", customer, status: "active" } } };
    expect((await post(JSON.stringify(event), "")).status).toBe(400);
    expect((await send(event, "whsec_other")).status).toBe(400);
    const good = JSON.stringify(event), header = crypto.generateTestHeaderString({ payload: good, secret: "whsec_test" });
    expect((await post(good.replace("active", "trialing"), header)).status).toBe(400);
    expect(await tier(x)).toBe("free");
  });
  it("follows a subscription from start to finish", async () => {
    const x = await newRunner(), customer = await customerFor(x.user), id = `sub_${customer}`;
    expect(await customerFor(x.user)).toBe(customer);
    await subscription(id, customer, "incomplete", "price_pm", "created"); expect(await tier(x)).toBe("free");
    await subscription(id, customer, "active"); expect(await tier(x)).toBe("premium");
    await subscription(id, customer, "active", "price_em"); expect(await tier(x)).toBe("elite");
    await subscription(id, customer, "past_due", "price_em"); expect(await tier(x)).toBe("elite");
    const first = (await must(x.db.from("subscriptions").select("past_due_since").single())).past_due_since; expect(first).not.toBeNull();
    await subscription(id, customer, "past_due", "price_em"); expect((await must(x.db.from("subscriptions").select("past_due_since").single())).past_due_since).toBe(first);
    await subscription(id, customer, "active", "price_em"); expect((await must(x.db.from("subscriptions").select("past_due_since").single())).past_due_since).toBeNull();
    await subscription(id, customer, "canceled", "price_em", "deleted"); expect(await tier(x)).toBe("free");
    expect((await must(x.db.from("notifications").select("title"))).map((r) => r.title).sort()).toEqual(["Welcome to Premium", "Your subscription has ended"]);
  });
  it("ignores repeats and late events", async () => {
    const x = await newRunner(), customer = await customerFor(x.user), id = `sub_${customer}`, event = `evt_same_${customer}`;
    expect(await (await subscription(id, customer, "active", "price_pm", "created", event)).json()).toEqual({ result: "updated" });
    expect(await (await subscription(id, customer, "active", "price_pm", "created", event)).json()).toEqual({ result: "duplicate" });
    // An old "incomplete" event arrives last. Stripe itself says the subscription is active.
    const stale = { id, object: "subscription", customer, status: "incomplete", items: { data: [] } };
    await send({ id: `evt_late_${customer}`, object: "event", type: "customer.subscription.created", created: 1000, data: { object: stale } });
    expect(await tier(x)).toBe("premium");
    // The end of an older subscription must not remove access from the current one.
    await subscription(`${id}_old`, customer, "canceled", "price_pm", "deleted"); expect(await tier(x)).toBe("premium");
  });
  it("asks Stripe to retry when a price is unknown, and does not mark the event as done", async () => {
    const x = await newRunner(), customer = await customerFor(x.user), event = `evt_retry_${customer}`;
    expect((await subscription(`sub_${customer}`, customer, "active", "price_unknown", "created", event)).status).toBe(500); expect(await tier(x)).toBe("free");
    expect((await subscription(`sub_${customer}`, customer, "active", "price_pm", "created", event)).status).toBe(200); expect(await tier(x)).toBe("premium");
  });
  it("cancels billing before an account is deleted", async () => {
    const x = await newRunner(), customer = await customerFor(x.user); await subscription(`sub_del_${customer}`, customer, "active");
    await cancelForDeletion(x.user.id);
    expect(await (await fetch("http://localhost:4011/cancelled")).json()).toContain(`sub_del_${customer}`);
  });
});
describe("AI coach", () => {
  it("sends the plan but nothing that identifies the runner", async () => {
    const { text, codes } = await buildContext(c);
    expect(text).toContain("Test Marathon"); expect(codes.size).toBeGreaterThan(5);
    for (const secret of [c.user.email, c.user.id, "1988", "calf"]) expect(text).not.toContain(secret);
  });
  it("only ever proposes a change", async () => {
    const context = await buildContext(c), { data } = await ask(context.text, [], "Please shorten my next run");
    expect(data.action?.type).toBe("scale");
    const r = await propose(c, (await loadPlan(c))!.id, data.action!, context.codes);
    expect(r.note).toBeNull();
    expect((await must(c.db.from("plan_adjustments").select("status, source").eq("id", r.id!).single()))).toEqual({ status: "pending", source: "coach" });
    // Asking again replaces the open suggestion instead of adding a copy.
    const again = await propose(c, (await loadPlan(c))!.id, data.action!, context.codes), rows = await must(c.db.from("plan_adjustments").select("id, status").in("id", [r.id!, again.id!]));
    expect(Object.fromEntries(rows.map((x) => [x.id, x.status]))).toEqual({ [r.id!]: "expired", [again.id!]: "pending" });
  });
  it("rejects malformed answers and changes that break the rules", async () => {
    await expect(ask("x", [], "broken")).rejects.toMatchObject({ code: "invalid" });
    const context = await buildContext(c), code = [...context.codes.keys()].at(-1)!, act = { type: "move" as const, workout: code, to_date: "2020-01-01", factor: null, title: "x", reason: "x" };
    expect((await propose(c, (await loadPlan(c))!.id, act, context.codes))).toMatchObject({ id: null, note: expect.stringMatching(/ruled it out/) });
    expect((await propose(c, (await loadPlan(c))!.id, { ...act, workout: "S999" }, context.codes)).id).toBeNull();
  });
  it("counts only answered questions", async () => {
    const before = await coachUsage(c.user.id, TODAY); await logCoach(c.user.id, { outcome: "unavailable" }); await logCoach(c.user.id, { outcome: "answered" });
    expect(await coachUsage(c.user.id, TODAY)).toBe(before + 1);
  });
});
describe("daily job", () => {
  const run = (auth: string) => cron(new NextRequest("http://localhost:3000/api/cron/daily", { headers: { authorization: auth } }));
  it("needs its secret", async () => { expect((await run("Bearer nope")).status).toBe(401); expect((await run("")).status).toBe(401); });
  it("notifies once, however often it runs, and purges old data", async () => {
    await must(admin().from("app_errors").insert({ scope: "old", message: "x", created_at: "2020-01-01" }));
    const first = await (await run("Bearer test-cron")).json(); expect(first.failed).toBe(0); expect(first.refreshed).toBeGreaterThan(0);
    const count = async () => (await must((await reload(c)).db.from("notifications").select("id"))).length, one = await count();
    await run("Bearer test-cron"); expect(await count()).toBe(one); expect(one).toBeGreaterThan(0);
    expect((await must(admin().from("app_errors").select("id").eq("scope", "old"))).length).toBe(0);
  });
});
