import Link from "next/link";
import { IncidentList } from "@/features/incidents/components/IncidentList";
import { getAdminDashboard } from "@/features/incidents/queries";

function Stat({ label, value, href, testId }: { label: string; value: number; href: string; testId?: string }) {
  return (
    <Link href={href} className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-6 hover:bg-surface-container-low">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">{label}</p>
      <p className="mt-2 font-headline text-3xl font-extrabold text-on-surface" data-testid={testId}>{value}</p>
    </Link>
  );
}

export default async function AdminDashboard() {
  const d = await getAdminDashboard();
  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Awaiting review" value={d.awaitingReview} href="/admin/incidents" testId="awaiting-review" />
        <Stat label="Active students" value={d.activeStudents} href="/admin/students" />
        <Stat label="Active staff" value={d.activeStaff} href="/admin/staff" />
        <Stat label="Pending invites" value={d.pendingInvites} href="/admin/staff" />
      </div>
      <section className="space-y-3">
        <h2 className="font-headline font-bold text-lg text-on-surface">Recently shared with parents</h2>
        <IncidentList incidents={d.recentApproved} hrefBase="/admin/incidents" emptyText="Nothing shared yet." />
      </section>
    </div>
  );
}
