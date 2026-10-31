import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { ClassForm } from "@/features/classes/components/ClassForm";
import { ClassStudentsEditor } from "@/features/classes/components/ClassStudentsEditor";
import { ClassTeachersEditor } from "@/features/classes/components/ClassTeachersEditor";
import { getClassWithStudents, listStudentsNotInClass, listTeachers } from "@/features/classes/queries";
import { plural } from "@/lib/format";

export default async function AdminClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cls = await getClassWithStudents(id);
  if (!cls) notFound();
  const [teachers, candidates] = await Promise.all([listTeachers(), listStudentsNotInClass(id)]);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={cls.name} subtitle={plural(cls.students.length, "student")} backHref="/admin/classes" />
      <ClassForm teachers={teachers} cls={cls} />
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <ClassTeachersEditor classId={cls.id} teachers={teachers} assigned={cls.teacherIds} />
        <ClassStudentsEditor classId={cls.id} students={cls.students} candidates={candidates} />
      </div>
    </div>
  );
}
