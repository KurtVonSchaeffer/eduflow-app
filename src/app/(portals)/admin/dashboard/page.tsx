import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/ui/stat-card";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { getAdminDashboard } from "@/features/incidents/queries";

export default async function AdminDashboard() {
  const d = await getAdminDashboard();
  return (
    <div className="flex flex-col gap-8">
      <PageHeader title="Dashboard" subtitle="What needs your attention today." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard tone="rose" label="Awaiting review" value={d.awaitingReview} href="/admin/incidents" testId="awaiting-review" />
        <StatCard tone="lavender" label="Active students" value={d.activeStudents} href="/admin/students" />
        <StatCard tone="mint" label="Active staff" value={d.activeStaff} href="/admin/staff" />
        <StatCard tone="peach" label="Pending invites" value={d.pendingInvites} href="/admin/staff" />
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="font-headline text-lg font-bold text-ink">Recently shared with parents</h2>
        <IncidentList incidents={d.recentApproved} hrefBase="/admin/incidents" emptyText="Nothing shared yet." />
      </section>
    </div>
  );
}
