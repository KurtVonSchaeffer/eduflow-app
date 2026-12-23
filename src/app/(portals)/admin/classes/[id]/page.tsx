import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ClassForm } from "@/features/classes/components/ClassForm";
import { ClassStudentsEditor } from "@/features/classes/components/ClassStudentsEditor";
import { ClassTeachersEditor } from "@/features/classes/components/ClassTeachersEditor";
import { UnarchiveClassButton } from "@/features/classes/components/UnarchiveClassButton";
import { getClassWithStudents, listSchoolGradeOptions, listStudentsNotInClass, listTeachers } from "@/features/classes/queries";
import { formatDate, plural } from "@/lib/format";

export default async function AdminClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cls = await getClassWithStudents(id);
  if (!cls) notFound();

  if (cls.archived_at) {
    return (
      <div className="flex flex-col gap-5">
        <PageHeader
          title={cls.name}
          subtitle={`Archived on ${formatDate(cls.archived_at)}${cls.academic_year ? ` · ${cls.academic_year}` : ""}`}
          backHref="/admin/classes?view=archived"
          actions={<UnarchiveClassButton classId={cls.id} name={cls.name} />}
        />
        <Card title="This class is archived">
          <p className="text-sm text-ink-muted">
            It was archived when the school moved to a new year. Its history stays: learners who left are still linked to
            it and their updates are kept. To change the class or add learners, restore it first.
          </p>
        </Card>
      </div>
    );
  }

  const [teachers, candidates, gradeOptions] = await Promise.all([
    listTeachers(),
    listStudentsNotInClass(id),
    listSchoolGradeOptions(cls.grade),
  ]);
  return (
    <div className="flex flex-col gap-5">
      <PageHeader title={cls.name} subtitle={plural(cls.students.length, "student")} backHref="/admin/classes" />
      <ClassForm teachers={teachers} cls={cls} gradeOptions={gradeOptions} />
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <ClassTeachersEditor classId={cls.id} teachers={teachers} assigned={cls.teacherIds} />
        <ClassStudentsEditor classId={cls.id} students={cls.students} candidates={candidates} />
      </div>
    </div>
  );
}
