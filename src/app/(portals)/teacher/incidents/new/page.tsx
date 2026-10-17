import Link from "next/link";
import { listMyStudents } from "@/features/classes/queries";
import { IncidentForm } from "@/features/incidents/components/IncidentForm";

export default async function NewIncidentPage() {
  const students = await listMyStudents();
  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <Link href="/teacher/incidents" className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">← Incidents</Link>
      <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Log an incident or observation</h1>
      {students.length === 0 ? (
        <p className="text-sm text-on-surface-variant">You have no students yet. Ask your administrator to assign you to a class.</p>
      ) : (
        <IncidentForm students={students} />
      )}
    </div>
  );
}
