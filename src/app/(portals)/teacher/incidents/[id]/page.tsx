import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { AttachmentList } from "@/features/attachments/components/AttachmentList";
import { AttachmentManager } from "@/features/attachments/components/AttachmentManager";
import { listAttachments } from "@/features/attachments/queries";
import { EarlierWording } from "@/features/discipline/components/EarlierWording";
import { listIncidentVersions } from "@/features/discipline/queries";
import { IncidentDetailView } from "@/features/incidents/components/IncidentDetailView";
import { IncidentForm } from "@/features/incidents/components/IncidentForm";
import { IncidentStatusBadge } from "@/features/incidents/components/IncidentStatusBadge";
import { TeacherIncidentActions } from "@/features/incidents/components/TeacherIncidentActions";
import { listObservationTypes, phaseForStudent } from "@/features/grade-views/queries";
import { getIncident } from "@/features/incidents/queries";
import { getProfile } from "@/lib/auth";

export default async function TeacherIncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [incident, profile] = await Promise.all([getIncident(id), getProfile()]);
  if (!incident || !profile) notFound();
  const mine = incident.reported_by === profile.id;
  const editable = mine && incident.status === "draft";
  const [phase, observationTypes, attachments, versions] = await Promise.all([
    editable ? phaseForStudent(incident.student_id) : null,
    editable ? listObservationTypes() : [],
    listAttachments({ incidentId: incident.id }),
    listIncidentVersions(incident.id),
  ]);
  return (
    <div className="flex flex-col gap-4">
      <div>
        <PageHeader title={incident.title} subtitle={incident.studentName} backHref="/teacher/incidents" />
        <div className="-mt-3">
          <IncidentStatusBadge status={incident.status} />
        </div>
      </div>
      {incident.status === "rejected" && incident.review_note && (
        <section className="rounded-card bg-rose-from p-5">
          <h2 className="text-xs font-bold tracking-wider text-rose-ink uppercase">Administrator&apos;s note</h2>
          <p className="mt-1 text-sm whitespace-pre-wrap text-ink">{incident.review_note}</p>
        </section>
      )}
      {editable ? (
        <IncidentForm incident={incident} observationTypes={observationTypes} phaseId={phase?.id ?? null} />
      ) : (
        <IncidentDetailView incident={incident} />
      )}
      {editable ? (
        <Card title="Photos and files">
          <p className="mb-3 text-sm text-ink-muted">
            Staff only. An administrator decides which files, if any, the learner&apos;s parents can see.
          </p>
          <AttachmentManager target={{ kind: "incident", id: incident.id }} initial={attachments} canUpload removableBy={profile.id} />
        </Card>
      ) : (
        attachments.length > 0 && (
          <Card title="Photos and files">
            <AttachmentList attachments={attachments} label="Attached" />
          </Card>
        )
      )}
      <EarlierWording versions={versions} />
      {mine && <TeacherIncidentActions id={incident.id} status={incident.status} />}
    </div>
  );
}
