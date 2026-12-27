import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { sastToday } from "@/features/attendance/logic";
import { getClassWithStudents, isTaughtBy } from "@/features/classes/queries";
import { CommentsForm } from "@/features/marks/components/CommentsForm";
import { TermTabs } from "@/features/marks/components/TermTabs";
import { subjectSummary, termFrom, termOf } from "@/features/marks/logic";
import { getReportPreview } from "@/features/marks/queries";
import { requireRole } from "@/lib/auth";

export default async function ReportCommentsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query, me] = await Promise.all([params, searchParams, requireRole("teacher")]);
  const cls = await getClassWithStudents(id);
  if (!cls || !isTaughtBy(cls, me.id)) notFound();
  const term = termFrom(query.term, termOf(sastToday(new Date())));
  const preview = await getReportPreview(cls.id, term);
  const base = `/teacher/classes/${cls.id}/marks`;
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title={`Report comments for ${cls.name}`} subtitle="Parents read these on the report card, once the school office releases it." backHref={`${base}?term=${term}`} />
      <TermTabs term={term} href={`${base}/comments`} />
      <CommentsForm
        key={term}
        classId={cls.id}
        term={term}
        readOnly={cls.archived_at !== null}
        learners={cls.students.map((s) => {
          const p = preview.get(s.id);
          return { id: s.id, name: `${s.firstName} ${s.lastName}`, results: subjectSummary(p?.subjects ?? []), comment: p?.comment ?? "" };
        })}
      />
    </div>
  );
}
