import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { AttachmentManager } from "@/features/attachments/components/AttachmentManager";
import { listAttachments } from "@/features/attachments/queries";
import { EarlierWording } from "@/features/discipline/components/EarlierWording";
import { listIncidentVersions } from "@/features/discipline/queries";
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
  const [parentsEmailed, phase, reads, attachments, versions] = await Promise.all([
    approved ? countParentsEmailed(incident.id) : undefined,
    reviewing ? phaseForStudent(incident.student_id) : null,
    approved ? getIncidentReadSummary(incident.id) : null,
    listAttachments({ incidentId: incident.id }),
    listIncidentVersions(incident.id),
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
      {attachments.length > 0 && (
        <Card title="Photos and files">
          <p className="mb-3 text-sm text-ink-muted">
            Files stay staff-only unless you tick &ldquo;Share with parents&rdquo;. Parents see shared files once the update is
            approved.
          </p>
          <AttachmentManager
            target={{ kind: "incident", id: incident.id }}
            initial={attachments}
            canUpload={false}
            canShare
            removableBy="all"
          />
        </Card>
      )}
      <EarlierWording versions={versions} />
      {reads && <IncidentReadReceipts reads={reads} />}
    </div>
  );
}
