// Local stand-ins for Stripe and the AI provider, so tests never call the real services.
import { createServer } from "node:http";

const body = (req) => new Promise((r) => { let s = ""; req.on("data", (c) => (s += c)); req.on("end", () => r(s)); });
export const cancelled = [];
const subscriptions = new Map(); // What the stand-in Stripe currently holds, set by tests through /__subscription.
/** Requests the stand-in device services received, and what they answer. Tests change these. */
export const device = { calls: [], permissions: ["ACTIVITY_EXPORT", "HEALTH_EXPORT"], alive: true, refreshed: 0, tokenStatus: 200, exercises: [] };
export function startStubs(port = 4010) {
  return createServer(async (req, res) => {
    const text = await body(req), json = (o, status = 200) => { res.writeHead(status, { "content-type": "application/json", "request-id": "req_stub" }); res.end(JSON.stringify(o)); };
    const url = req.url.split("?")[0];
    if (url === "/v1/customers") return json({ id: `cus_${Date.now()}${Math.floor(Math.random() * 1e4)}`, object: "customer" });
    if (url === "/v1/checkout/sessions") return json({ id: "cs_1", object: "checkout.session", url: `http://localhost:${port}/pay?${text}` });
    if (url === "/v1/billing_portal/sessions") return json({ id: "bps_1", object: "billing_portal.session", url: `http://localhost:${port}/portal` });
    if (url === "/__subscription") { const s = JSON.parse(text); subscriptions.set(s.id, s); return json(s); }
    if (url.startsWith("/v1/subscriptions/") && req.method === "GET") { const s = subscriptions.get(url.split("/").pop()); return s ? json(s) : json({ error: { message: "No such subscription", type: "invalid_request_error" } }, 404); }
    if (url.startsWith("/v1/subscriptions/") && req.method === "DELETE") { cancelled.push(url.split("/").pop()); return json({ id: url.split("/").pop(), object: "subscription", status: "canceled" }); }
    if (url === "/cancelled") return json(cancelled);
    if (url === "/pay" || url === "/portal") { res.writeHead(200, { "content-type": "text/html" }); return res.end(`<h1>Stripe stand-in: ${url.slice(1)}</h1>`); }
    const [, kind, ...rest] = url.split("/"), at = `/${rest.join("/")}`;
    if (["garmin", "polar", "whoop"].includes(kind)) {
      device.calls.push({ kind, method: req.method, at, auth: req.headers.authorization ?? null, body: text });
      const none = () => { res.writeHead(204); res.end(); };
      if (at === "/token") {
        const f = new URLSearchParams(text);
        if (device.tokenStatus !== 200) return json({ error: "invalid_grant" }, device.tokenStatus);
        if (kind === "garmin" && f.get("grant_type") === "authorization_code" && !(f.get("code_verifier")?.length >= 43)) return json({ error: "invalid_grant" }, 400);
        if (f.get("grant_type") === "refresh_token") device.refreshed++;
        return json({ access_token: `${kind}-access-${device.refreshed}`, refresh_token: kind === "polar" ? undefined : `${kind}-refresh-${device.refreshed}`, expires_in: 86400, x_user_id: kind === "polar" ? 4711 : undefined });
      }
      if (!device.alive) return json({}, 401);
      if (req.method === "DELETE") return none();
      if (at === "/user/id") return json({ userId: device.garminId ?? "garmin-user-1" });
      if (at === "/user/permissions") return json({ permissions: device.permissions });
      if (at === "/users" && req.method === "POST") return json({}, 409);
      if (at === "/exercises") return json(device.exercises);
      if (at === "/users/sleep") return none();
      if (at === "/users/nightly-recharge") return json({ recharges: [{ date: "2026-12-20", heart_rate_variability_avg: 61 }] });
      return json({ records: [] });
    }
    if (url === "/v1/messages") {
      const last = JSON.parse(text).messages.at(-1).content, q = (typeof last === "string" ? last : last.map((b) => b.text).join("")), question = q.split("</runner_data>").pop();
      const today = q.match(/Today:.*?\((\d{4}-\d\d-\d\d)\)/)?.[1] ?? "";
      const easy = [...q.matchAll(/^(S\d+) \| (\d{4}-\d\d-\d\d).*?km.*\| planned$/gm)].find((m) => m[2] > today);
      const out = /broken/.test(question) ? "this is not json" : JSON.stringify(/shorten/i.test(question) && easy
        ? { reply: "You have had a busy week, so a shorter run makes sense. Check the change below.", refer: false, page: null, action: { type: "scale", workout: easy[1], to_date: null, factor: 0.7, title: "Shorten your next run", reason: "It keeps the habit going while you recover." } }
        : { reply: "Easy runs build endurance without wearing you out.\n\n- Keep the effort light\n- You should be able to chat", refer: false, page: /goal/i.test(question) ? "goal" : null, action: null });
      return json({ id: "msg_1", type: "message", role: "assistant", model: "stub", content: [{ type: "text", text: out }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 900, output_tokens: 60 } });
    }
    json({ error: { message: `No stub for ${req.method} ${url}` } }, 404);
  }).listen(port);
}
