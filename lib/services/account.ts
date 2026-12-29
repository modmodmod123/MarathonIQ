import "server-only";
import { disconnectAll } from "@/lib/integrations/service";
import { cancelForDeletion } from "@/lib/integrations/stripe";
import { cancelContract } from "@/lib/services/contracts";
import { must } from "@/lib/services/profile";
import { admin } from "@/lib/supabase/admin";

/** Guests have a login like everyone else, with an address that can never receive email. It is not shown anywhere. */
export const guestEmail = () => `guest-${crypto.randomUUID()}@guest.invalid`;

/** Deletes the login and, through cascading foreign keys, every row that belongs to it. */
export async function eraseAccount(user: { id: string; email: string }, firstName: string) {
  // Leaving within the first 14 days counts as cancelling the contract, so the refund owed is recorded.
  await cancelContract(user, firstName);
  await cancelForDeletion(user.id); // Never leave someone paying for an account that no longer exists.
  await disconnectAll(user.id);
  await must(admin().from("support_requests").delete().eq("user_id", user.id));
  const { error } = await admin().auth.admin.deleteUser(user.id);
  if (error) throw error;
}
/** Deletes guests who can no longer come back to their plan. */
export async function eraseStaleGuests() {
  for (const id of await must(admin().rpc("stale_guests"))) await eraseAccount({ id, email: "" }, "Guest");
}
