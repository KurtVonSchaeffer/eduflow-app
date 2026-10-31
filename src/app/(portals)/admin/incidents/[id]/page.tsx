import { formatDate } from "@/lib/format";
import Link from "next/link";
import { notFound } from "next/navigation";
import { IncidentDetailView } from "@/features/incidents/components/IncidentDetailView";
import { IncidentStatusBadge } from "@/features/incidents/components/IncidentStatusBadge";
import { ReviewPanel } from "@/features/incidents/components/ReviewPanel";
import { getIncident } from "@/features/incidents/queries";

export default async function AdminIncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const incident = await getIncident(id);
  if (!incident) notFound();
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link href="/admin/incidents" className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">← Incidents</Link>
      <header className="space-y-2">
        <IncidentStatusBadge status={incident.status} />
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">{incident.title}</h1>
        <p className="text-sm text-on-surface-variant">
          {incident.studentName}
          {incident.reviewerName && incident.reviewed_at
            ? ` · reviewed by ${incident.reviewerName} on ${formatDate(incident.reviewed_at)}`
            : ""}
        </p>
      </header>
      {incident.status === "rejected" && incident.review_note && (
        <section className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          <p className="text-xs font-bold uppercase tracking-wider text-red-800">Sent back with note</p>
          <p className="mt-1 whitespace-pre-wrap">{incident.review_note}</p>
        </section>
      )}
      <IncidentDetailView incident={incident} />
      <ReviewPanel id={incident.id} status={incident.status} title={incident.title} />
    </div>
  );
}
