import { notFound } from "next/navigation";
import { getVisibleStudent } from "@/features/classes/queries";

export default async function TeacherStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const student = await getVisibleStudent(id); // RLS: only students this teacher teaches
  if (!student) notFound();
  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <header>
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">
          {student.first_name} {student.last_name}
        </h1>
        <p className="text-sm text-on-surface-variant">
          <span className="font-mono">{student.admission_number}</span> · {student.classes?.name ?? "No class"}
        </p>
      </header>
      <section className="bg-surface-container-lowest rounded-xl border border-outline-variant/10 p-6">
        <h2 className="font-headline font-bold text-lg text-on-surface mb-2">Incidents &amp; observations</h2>
        <p className="text-sm text-on-surface-variant">No incidents recorded for this student.</p>
      </section>
    </div>
  );
}
