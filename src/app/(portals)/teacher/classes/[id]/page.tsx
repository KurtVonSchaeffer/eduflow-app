import Link from "next/link";
import { notFound } from "next/navigation";
import { getClassWithStudents } from "@/features/classes/queries";

export default async function TeacherClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cls = await getClassWithStudents(id); // RLS: only classes this teacher teaches
  if (!cls) notFound();
  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <Link href="/teacher/classes" className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">← My classes</Link>
      <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">{cls.name}</h1>
      {cls.students.length === 0 ? (
        <p className="text-sm text-on-surface-variant">No students in this class yet.</p>
      ) : (
        <ul className="divide-y divide-outline-variant/10 bg-surface-container-lowest rounded-xl border border-outline-variant/10">
          {cls.students.map((s) => (
            <li key={s.id}>
              <Link href={`/teacher/students/${s.id}`} className="flex items-center justify-between p-4 hover:bg-surface-container-low">
                <span className="font-medium text-on-surface">{s.lastName}, {s.firstName}</span>
                <span className="font-mono text-xs text-on-surface-variant">{s.admissionNumber}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
