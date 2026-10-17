import Link from "next/link";
import { ClassForm } from "@/features/classes/components/ClassForm";
import { listClasses, listTeachers } from "@/features/classes/queries";

export default async function AdminClassesPage() {
  const [classes, teachers] = await Promise.all([listClasses(), listTeachers()]);
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Classes</h1>
      <ClassForm teachers={teachers} />
      {classes.length === 0 ? (
        <p className="text-sm text-on-surface-variant">No classes yet.</p>
      ) : (
        <table className="w-full text-sm bg-surface-container-lowest rounded-xl overflow-hidden">
          <thead className="text-left text-[11px] uppercase tracking-wider text-on-surface-variant">
            <tr><th className="p-3">Class</th><th className="p-3">Year</th><th className="p-3">Teachers</th><th className="p-3">Students</th></tr>
          </thead>
          <tbody className="divide-y divide-outline-variant/10">
            {classes.map((c) => (
              <tr key={c.id}>
                <td className="p-3"><Link href={`/admin/classes/${c.id}`} className="font-medium text-on-surface hover:underline">{c.name}</Link></td>
                <td className="p-3">{c.academic_year ?? "—"}</td>
                <td className="p-3">{c.teacherNames.join(", ") || "—"}</td>
                <td className="p-3">{c.studentCount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
