import Link from "next/link";
import { listMyClasses } from "@/features/classes/queries";

export default async function TeacherClassesPage() {
  const classes = await listMyClasses();
  return (
    <div className="max-w-3xl mx-auto px-6 py-8 space-y-6">
      <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">My classes</h1>
      {classes.length === 0 ? (
        <p className="text-sm text-on-surface-variant">You haven&apos;t been assigned to a class yet. Ask your administrator.</p>
      ) : (
        <ul className="divide-y divide-outline-variant/10 bg-surface-container-lowest rounded-xl border border-outline-variant/10">
          {classes.map((c) => (
            <li key={c.id}>
              <Link href={`/teacher/classes/${c.id}`} className="flex items-center justify-between p-4 hover:bg-surface-container-low">
                <span className="font-semibold text-on-surface">{c.name}</span>
                <span className="text-xs text-on-surface-variant">{c.academic_year} · {c.studentCount} students</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
