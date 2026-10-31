import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getClassWithStudents } from "@/features/classes/queries";

export default async function TeacherClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cls = await getClassWithStudents(id); // RLS: only classes this teacher teaches
  if (!cls) notFound();
  return (
    <div>
      <PageHeader title={cls.name} subtitle={`${cls.students.length} students`} backHref="/teacher/classes" />
      {cls.students.length === 0 ? (
        <EmptyState illustration="folder" title="No students in this class yet." />
      ) : (
        <ul className="flex flex-col gap-2">
          {cls.students.map((s) => (
            <li key={s.id}>
              <Link href={`/teacher/students/${s.id}`} className="flex items-center gap-3 rounded-card bg-surface p-3 pr-4 shadow-card transition duration-150 hover:-translate-y-0.5 active:scale-[0.99]">
                <Avatar name={`${s.firstName} ${s.lastName}`} tone="peach" />
                <span className="min-w-0 flex-1 truncate font-medium text-ink">{s.lastName}, {s.firstName}</span>
                <span className="font-mono text-xs text-ink-muted">{s.admissionNumber}</span>
                <ChevronRight aria-hidden className="size-4 text-ink-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
