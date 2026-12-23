import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LatestAnnouncements } from "@/features/announcements/components/LatestAnnouncements";
import { listAnnouncements } from "@/features/announcements/queries";
import { addDays, sastToday } from "@/features/attendance/logic";
import { ComingUp } from "@/features/calendar/components/ComingUp";
import { FeesDue } from "@/features/fees/components/FeesDue";
import { listFeesDue } from "@/features/fees/queries";
import { ParentFundraisers } from "@/features/fundraisers/components/ParentFundraisers";
import { listFundraisersOrNone } from "@/features/fundraisers/queries";
import { markAnnouncementsRead } from "@/features/read-receipts/queries";
import { ChildCard } from "@/features/guardians/components/ChildCard";
import { listMyChildren } from "@/features/guardians/queries";
import { ParentSlips } from "@/features/permission-slips/components/ParentSlips";
import { listParentSlips } from "@/features/permission-slips/queries";
import { AcceptPolicyCard } from "@/features/privacy/components/AcceptPolicyCard";
import { childrenNeedingConsent, hasPolicyToAccept } from "@/features/privacy/queries";

/** How long a fundraiser that ended stays, so parents see what the school raised. */
const ENDED_FUNDRAISER_DAYS = 14;

export default async function ParentDashboard() {
  const today = sastToday(new Date());
  const [children, announcements, fundraisers, policyToAccept, slips, feesDue, needingConsent] = await Promise.all([
    listMyChildren(),
    listAnnouncements({ limit: 3, pinnedFirst: true }),
    listFundraisersOrNone({ endingFrom: addDays(today, -ENDED_FUNDRAISER_DAYS) }),
    hasPolicyToAccept(),
    listParentSlips(),
    listFeesDue(),
    childrenNeedingConsent(),
  ]);
  await markAnnouncementsRead(announcements.map((a) => a.id)); // shown in full here, so seen (spec §4)
  return (
    <div className="rise-stagger flex flex-col gap-6">
      <header>
        <h1 className="font-headline text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-4xl">Your children</h1>
        <p className="mt-1 text-sm text-ink-muted">Updates from school about your children.</p>
      </header>
      {policyToAccept && <AcceptPolicyCard />}
      {needingConsent.length > 0 && (
        <div className="rounded-card bg-surface p-5 shadow-card" data-testid="consent-prompt">
          <p className="font-semibold text-ink">Please record consent for your child</p>
          <ul className="mt-2 text-sm text-ink-muted">
            {needingConsent.map((c) => (
              <li key={c.id}>
                <Link href={`/parent/children/${c.id}`} className="font-semibold text-ink underline">{c.firstName}</Link>
                {" "}needs a parent or guardian to accept the privacy notice.
              </li>
            ))}
          </ul>
        </div>
      )}
      <ParentSlips slips={slips} today={today} />
      <FeesDue due={feesDue} />
      <LatestAnnouncements announcements={announcements} href="/parent/announcements" />
      <ComingUp href="/parent/calendar" />
      <ParentFundraisers fundraisers={fundraisers} today={today} />
      {children.length === 0 ? (
        <EmptyState
          illustration="star"
          title="No children linked yet"
          body="Use the link code from your child's school to see their updates."
          action={
            <Button asChild>
              <Link href="/parent/add-child">Add a child</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {children.map((c, i) => <ChildCard key={c.id} child={c} index={i} />)}
        </div>
      )}
    </div>
  );
}
