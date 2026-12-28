import type { Server } from "node:http";
import { NextRequest } from "next/server";
import Stripe from "stripe";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { GET as cron } from "@/app/api/cron/daily/route";
import { POST as webhook } from "@/app/api/stripe/webhook/route";
import { ask, buildContext, coachUsage, logCoach, propose } from "@/lib/coach/service";
import { cancelForDeletion, customerFor } from "@/lib/integrations/stripe";
import { must } from "@/lib/services/profile";
import { createPlan, loadPlan, type Ctx } from "@/lib/services/training";
import { admin } from "@/lib/supabase/admin";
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
