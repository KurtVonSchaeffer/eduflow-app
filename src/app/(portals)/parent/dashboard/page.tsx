import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { LatestAnnouncements } from "@/features/announcements/components/LatestAnnouncements";
import { listAnnouncements } from "@/features/announcements/queries";
import { ComingUp } from "@/features/calendar/components/ComingUp";
import { markAnnouncementsRead } from "@/features/read-receipts/queries";
import { ChildCard } from "@/features/guardians/components/ChildCard";
import { listMyChildren } from "@/features/guardians/queries";

export default async function ParentDashboard() {
  const [children, announcements] = await Promise.all([listMyChildren(), listAnnouncements({ limit: 3, pinnedFirst: true })]);
  await markAnnouncementsRead(announcements.map((a) => a.id)); // shown in full here, so seen (spec §4)
  return (
    <div className="rise-stagger flex flex-col gap-6">
      <header>
        <h1 className="font-headline text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-4xl">Your children</h1>
        <p className="mt-1 text-sm text-ink-muted">Updates from school about your children.</p>
      </header>
      <LatestAnnouncements announcements={announcements} href="/parent/announcements" />
      <ComingUp href="/parent/calendar" />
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
