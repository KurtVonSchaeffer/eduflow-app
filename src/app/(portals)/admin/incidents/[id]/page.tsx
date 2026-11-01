import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { IncidentDetailView } from "@/features/incidents/components/IncidentDetailView";
import { IncidentStatusBadge } from "@/features/incidents/components/IncidentStatusBadge";
import { ReviewPanel } from "@/features/incidents/components/ReviewPanel";
import { getIncident } from "@/features/incidents/queries";
import { phaseForStudent } from "@/features/grade-views/queries";
import { countParentsEmailed } from "@/features/notifications/queries";
import { IncidentReadReceipts } from "@/features/read-receipts/components/IncidentReadReceipts";
import { getIncidentReadSummary } from "@/features/read-receipts/queries";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";

export default async function AdminIncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const incident = await getIncident(id);
  if (!incident) notFound();
  const reviewing = incident.status === "submitted";
  const approved = incident.status === "approved";
  const [parentsEmailed, phase, reads] = await Promise.all([
    approved ? countParentsEmailed(incident.id) : undefined,
    reviewing ? phaseForStudent(incident.student_id) : null,
    approved ? getIncidentReadSummary(incident.id) : null,
  ]);
  const guidance = phase ? { phaseName: phase.name, text: phase.guidance } : null;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <PageHeader
          title={incident.title}
          subtitle={`${incident.studentName}${
            incident.reviewerName && incident.reviewed_at ? ` · reviewed by ${incident.reviewerName} on ${formatDate(incident.reviewed_at)}` : ""
          }`}
          backHref="/admin/incidents"
        />
        <div className="-mt-3">
          <IncidentStatusBadge status={incident.status} />
        </div>
      </div>
      {incident.status === "rejected" && incident.review_note && (
        <section className="rounded-card bg-rose-from p-5">
          <h2 className="text-xs font-bold tracking-wider text-rose-ink uppercase">Sent back with note</h2>
          <p className="mt-1 text-sm whitespace-pre-wrap text-ink">{incident.review_note}</p>
        </section>
      )}
      <div className={cn("grid gap-4", reviewing && "lg:grid-cols-2 lg:items-start")}>
        <IncidentDetailView incident={incident} />
        <ReviewPanel id={incident.id} status={incident.status} title={incident.title} parentsEmailed={parentsEmailed} guidance={guidance} />
      </div>
      {reads && <IncidentReadReceipts reads={reads} />}
    </div>
  );
}
