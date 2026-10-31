import Link from "next/link";
import { notFound } from "next/navigation";
import { ClassForm } from "@/features/classes/components/ClassForm";
import { ClassStudentsEditor } from "@/features/classes/components/ClassStudentsEditor";
import { ClassTeachersEditor } from "@/features/classes/components/ClassTeachersEditor";
import { getClassWithStudents, listStudentsNotInClass, listTeachers } from "@/features/classes/queries";

export default async function AdminClassPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const cls = await getClassWithStudents(id);
  if (!cls) notFound();
  const [teachers, candidates] = await Promise.all([listTeachers(), listStudentsNotInClass(id)]);
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link href="/admin/classes" className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">← Classes</Link>
      <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">{cls.name}</h1>
      <ClassForm teachers={teachers} cls={cls} />
      <ClassTeachersEditor classId={cls.id} teachers={teachers} assigned={cls.teacherIds} />
      <ClassStudentsEditor classId={cls.id} students={cls.students} candidates={candidates} />
    </div>
  );
}
