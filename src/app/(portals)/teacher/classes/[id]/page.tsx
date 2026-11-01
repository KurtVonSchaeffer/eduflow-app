import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { ClassRoster } from "@/features/classes/components/ClassRoster";
import { getClassWithStudents } from "@/features/classes/queries";
import { plural } from "@/lib/format";

export default async function TeacherClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cls = await getClassWithStudents(id); // RLS: only classes this teacher teaches
  if (!cls) notFound();
  return (
    <div>
      <PageHeader title={cls.name} subtitle={cls.archived_at ? "Archived class" : plural(cls.students.length, "student")} backHref="/teacher/classes" />
      <ClassRoster students={cls.students} />
    </div>
  );
}
