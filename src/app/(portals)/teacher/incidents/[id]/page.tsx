import Link from "next/link";
import { notFound } from "next/navigation";
import { IncidentDetailView } from "@/features/incidents/components/IncidentDetailView";
import { IncidentForm } from "@/features/incidents/components/IncidentForm";
import { IncidentStatusBadge } from "@/features/incidents/components/IncidentStatusBadge";
import { TeacherIncidentActions } from "@/features/incidents/components/TeacherIncidentActions";
import { getIncident } from "@/features/incidents/queries";
import { getProfile } from "@/lib/auth";

export default async function TeacherIncidentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [incident, profile] = await Promise.all([getIncident(id), getProfile()]);
  if (!incident || !profile) notFound();
  const mine = incident.reported_by === profile.id;
  const editable = mine && incident.status === "draft";
  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <Link href="/teacher/incidents" className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">← Incidents</Link>
      <header className="space-y-2">
        <IncidentStatusBadge status={incident.status} />
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">{incident.title}</h1>
        <p className="text-sm text-on-surface-variant">{incident.studentName}</p>
      </header>
      {incident.status === "rejected" && incident.review_note && (
        <section className="rounded-xl border border-red-200 bg-red-50 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-red-800">Administrator&apos;s note</p>
          <p className="mt-1 whitespace-pre-wrap text-sm text-red-900">{incident.review_note}</p>
        </section>
      )}
      {editable ? <IncidentForm incident={incident} /> : <IncidentDetailView incident={incident} />}
      {mine && <TeacherIncidentActions id={incident.id} status={incident.status} />}
    </div>
  );
}
