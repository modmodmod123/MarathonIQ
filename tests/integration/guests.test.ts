import { afterAll, describe, expect, it } from "vitest";
import { eraseStaleGuests, guestEmail } from "@/lib/services/account";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";
import { anon, cleanUp } from "./helpers";

const make = async (guest: boolean) => {
  const email = guest ? guestEmail() : `it-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`, password = "marathon2027";
  const { data, error } = await admin().auth.admin.createUser({ email, password, email_confirm: true, app_metadata: { guest }, user_metadata: { first_name: "Guest", terms: true } });
  if (error) throw error;
  return { id: data.user.id, email, password };
};
const exists = async (id: string) => Boolean((await admin().auth.admin.getUserById(id)).data.user);
afterAll(cleanUp);

describe("guests", () => {
  it("are kept while they are new", async () => { const g = await make(true); await eraseStaleGuests(); expect(await exists(g.id)).toBe(true); await admin().auth.admin.deleteUser(g.id); });
  it("cannot mark themselves as an account, or list others", async () => {
    const g = await make(true), db = anon(); await db.auth.signInWithPassword({ email: g.email, password: g.password });
    await db.auth.updateUser({ data: { guest: false } }); const { data } = await db.auth.refreshSession(); expect(data.user!.app_metadata.guest).toBe(true);
    for (const run of [db.rpc("stale_guests"), db.rpc("require_email_confirmation", { p_user: g.id })]) expect((await run).error?.code).toBe("42501");
    await admin().auth.admin.deleteUser(g.id);
  });
  it("lists nobody who has an account", async () => { const a = await make(false); expect(await must(admin().rpc("stale_guests"))).not.toContain(a.id); await admin().auth.admin.deleteUser(a.id); });
});
