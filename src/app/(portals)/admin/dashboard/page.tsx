import Link from "next/link";
import { Button } from "@/components/ui/button";
import { GradientCard } from "@/components/ui/gradient-card";
import { StatCard } from "@/components/ui/stat-card";
import { countClassesWithoutHomeroom } from "@/features/classes/queries";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { getAdminDashboard } from "@/features/incidents/queries";

export default async function AdminDashboard() {
  const [d, classesWithoutTeacher] = await Promise.all([getAdminDashboard(), countClassesWithoutHomeroom()]);
  return (
    <div className="rise-stagger flex flex-col gap-8">
      <h1 className="sr-only">Dashboard</h1>
      {d.awaitingReview > 0 ? (
        <GradientCard
          tone="rose"
          eyebrow="What needs your attention today"
          title={`${d.awaitingReview} ${d.awaitingReview === 1 ? "update is" : "updates are"} waiting for your review`}
          illustration="clipboard"
          action={
            <Button asChild size="sm">
              <Link href="/admin/incidents">Start reviewing</Link>
            </Button>
          }
        />
      ) : (
        <GradientCard tone="mint" eyebrow="What needs your attention today" title="Nothing waiting for review" illustration="check" />
      )}
      {classesWithoutTeacher > 0 && (
        <GradientCard
          tone="sky"
          eyebrow="Classes"
          title={`${classesWithoutTeacher} ${classesWithoutTeacher === 1 ? "class has" : "classes have"} no homeroom teacher`}
          meta={<p className="text-sm text-ink">New classes from a new school year start without teachers.</p>}
          action={
            <Button asChild size="sm">
              <Link href="/admin/classes">Assign teachers</Link>
            </Button>
          }
        />
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard tone="rose" label="Awaiting review" value={d.awaitingReview} href="/admin/incidents" testId="awaiting-review" />
        <StatCard tone="lavender" label="Active students" value={d.activeStudents} href="/admin/students" />
        <StatCard tone="mint" label="Active staff" value={d.activeStaff} href="/admin/staff" />
        <StatCard tone="peach" label="Pending invites" value={d.pendingInvites} href="/admin/staff" />
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-xl font-extrabold text-ink">Recently shared with parents</h2>
        <IncidentList incidents={d.recentApproved} hrefBase="/admin/incidents" emptyText="Nothing shared yet." />
      </section>
    </div>
  );
}
