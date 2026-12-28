import type { Metadata } from "next";
import Link from "next/link";
import { CancelContract } from "@/components/billing/cancel";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/surface";
import { requireOnboarded } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { CANCEL_DAYS } from "@/lib/legal";
import { cancellable, contractName, latestCancellation, statement } from "@/lib/services/contracts";
import { must } from "@/lib/services/profile";

export const metadata: Metadata = { title: "Cancel contract" };
/** The online cancellation function of section 115A: a statement the runner can check, then "Confirm cancellation". */
export default async function Page() {
  const { db, user, profile } = await requireOnboarded(), [sub, last] = await Promise.all([must(db.from("subscriptions").select("*").eq("user_id", user.id).single()), latestCancellation(user.id)]);
  const done = last && last.stripe_subscription_id === sub.stripe_subscription_id ? { sentAt: last.submitted_at, email: last.email, reference: last.id, emailed: Boolean(last.acknowledged_at) } : null;
  const contract = contractName(sub);
  return (
    <div className="max-w-2xl"><PageHeader title="Cancel contract" />
      {done || cancellable(sub) ? <CancelContract done={done} name={profile.first_name} email={user.email} contract={contract} ordered={sub.contract_started_at ? formatDate(sub.contract_started_at, "long") : ""} statement={statement({ contract })} />
        : <><p className="max-w-prose text-soft">There is no paid contract here that is less than {CANCEL_DAYS} days old. You can still stop the next renewal at any time under Subscription.</p><Button className="mt-6" variant="secondary" asChild><Link href="/app/subscription">Back to Subscription</Link></Button></>}
    </div>
  );
}
