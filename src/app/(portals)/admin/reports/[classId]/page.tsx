import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { sastToday } from "@/features/attendance/logic";
import { getClassWithStudents } from "@/features/classes/queries";
import { ReleaseReports } from "@/features/marks/components/ReleaseReports";
import { TermTabs } from "@/features/marks/components/TermTabs";
import { subjectSummary, termFrom, termOf } from "@/features/marks/logic";
import { getReleasedAt, getReportPreview } from "@/features/marks/queries";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";

export default async function AdminClassReportsPage({
  params,
  searchParams,
}: {
  params: Promise<{ classId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ classId }, query] = await Promise.all([params, searchParams, requireRole("admin")]);
  const cls = await getClassWithStudents(classId); // RLS: the admin's own school
  if (!cls) notFound();
  const term = termFrom(query.term, termOf(sastToday(new Date())));
  const [preview, releasedAt] = await Promise.all([getReportPreview(cls.id, term), getReleasedAt(cls.id, term)]);
  const hasMarks = [...preview.values()].some((p) => p.subjects.length > 0);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader
        title={`Report cards for ${cls.name}`}
        subtitle={releasedAt ? `Released to parents on ${formatDate(releasedAt)}. Below are the current marks and comments; parents see changes once you release again.` : "Not released yet. Below is what parents will see once you release."}
        backHref={`/admin/reports?term=${term}`}
      />
      <TermTabs term={term} href={`/admin/reports/${cls.id}`} />
      {(hasMarks || releasedAt) && <ReleaseReports classId={cls.id} term={term} released={releasedAt !== null} />}
      <Card title={`Term ${term}`}>
        <ul className="flex flex-col divide-y divide-line" data-testid="report-preview">
          {cls.students.map((s) => {
            const p = preview.get(s.id);
            return (
              <li key={s.id} className="flex flex-col gap-1 py-3">
                <p className="font-semibold text-ink">{`${s.firstName} ${s.lastName}`}</p>
                <p className="text-sm text-ink">{subjectSummary(p?.subjects ?? []) || "No marks, so no report."}</p>
                {p?.comment && <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink-muted">{p.comment}</p>}
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}
