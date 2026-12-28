import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { formatSchoolDate } from "@/features/attendance/logic";
import { getClassWithStudents, isTaughtBy } from "@/features/classes/queries";
import { MarkSheet } from "@/features/marks/components/MarkSheet";
import { RemoveAssessmentButton } from "@/features/marks/components/RemoveAssessmentButton";
import { getAssessment } from "@/features/marks/queries";
import { requireRole } from "@/lib/auth";

export default async function MarkSheetPage({ params }: { params: Promise<{ id: string; assessmentId: string }> }) {
  const [{ id, assessmentId }, me] = await Promise.all([params, requireRole("teacher")]);
  const cls = await getClassWithStudents(id);
  if (!cls || !isTaughtBy(cls, me.id)) notFound();
  const found = await getAssessment(cls.id, assessmentId);
  if (!found) notFound();
  const { assessment: a, marks } = found;
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={`${a.subject}: ${a.title}`}
        subtitle={`${cls.name}, term ${a.term}, ${formatSchoolDate(a.date)}`}
        backHref={`/teacher/classes/${cls.id}/marks?term=${a.term}`}
        actions={!cls.archived_at && <RemoveAssessmentButton classId={cls.id} id={a.id} title={a.title} />}
      />
      <MarkSheet
        assessmentId={a.id}
        title={a.title}
        outOf={a.outOf}
        shared={a.shared}
        readOnly={cls.archived_at !== null}
        learners={cls.students.map((s) => ({ id: s.id, firstName: s.firstName, lastName: s.lastName, admissionNumber: s.admissionNumber, mark: marks.get(s.id) ?? null }))}
      />
    </div>
  );
}
