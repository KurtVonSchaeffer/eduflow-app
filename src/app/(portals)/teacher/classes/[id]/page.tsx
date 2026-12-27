import { CalendarCheck, GraduationCap, NotebookPen } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { SendPhotos } from "@/features/attachments/components/SendPhotos";
import { canSendPhotosOf } from "@/features/attachments/queries";
import { ClassRoster } from "@/features/classes/components/ClassRoster";
import { getClassWithStudents, isTaughtBy } from "@/features/classes/queries";
import { requireRole } from "@/lib/auth";
import { plural } from "@/lib/format";

export default async function TeacherClassPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, requireRole("teacher")]);
  const cls = await getClassWithStudents(id); // RLS: only classes this teacher teaches
  if (!cls) notFound();
  const canSendPhotos = cls.students.length > 0 && (await canSendPhotosOf(cls.students[0].id));
  return (
    <div>
      <PageHeader
        title={cls.name}
        subtitle={cls.archived_at ? "Archived class" : plural(cls.students.length, "student")}
        backHref="/teacher/classes"
        actions={
          <>
            {canSendPhotos && <SendPhotos learners={cls.students.map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName}` }))} />}
            {isTaughtBy(cls, me.id) && (
              <>
                <Button asChild variant="soft">
                  <Link href={`/teacher/classes/${cls.id}/homework`}>
                    <NotebookPen aria-hidden className="size-4" />
                    Homework
                  </Link>
                </Button>
                <Button asChild variant="soft">
                  <Link href={`/teacher/classes/${cls.id}/marks`}>
                    <GraduationCap aria-hidden className="size-4" />
                    Marks
                  </Link>
                </Button>
              </>
            )}
            <Button asChild size="md">
              <Link href={`/teacher/classes/${cls.id}/register`}>
                <CalendarCheck aria-hidden className="size-4" />
                {cls.archived_at ? "Past registers" : "Take register"}
              </Link>
            </Button>
          </>
        }
      />
      <ClassRoster students={cls.students} />
    </div>
  );
}
