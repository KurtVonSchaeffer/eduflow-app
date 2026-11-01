import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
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
  const [phase, observationTypes] = editable
    ? await Promise.all([phaseForStudent(incident.student_id), listObservationTypes()])
    : [null, []];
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
      {mine && <TeacherIncidentActions id={incident.id} status={incident.status} />}
    </div>
  );
}
