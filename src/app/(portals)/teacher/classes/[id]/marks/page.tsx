import { MessageSquareText } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { PageHeader } from "@/components/ui/page-header";
import { formatSchoolDate, sastToday } from "@/features/attendance/logic";
import { getClassWithStudents, isTaughtBy } from "@/features/classes/queries";
import { AssessmentForm } from "@/features/marks/components/AssessmentForm";
import { TermTabs } from "@/features/marks/components/TermTabs";
import { termFrom, termOf } from "@/features/marks/logic";
import { listAssessments } from "@/features/marks/queries";
import { requireRole } from "@/lib/auth";

export default async function ClassMarksPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ id }, query, me] = await Promise.all([params, searchParams, requireRole("teacher")]);
  const cls = await getClassWithStudents(id);
  if (!cls || !isTaughtBy(cls, me.id)) notFound(); // grade heads can read other classes in their grade
  const today = sastToday(new Date());
  const term = termFrom(query.term, termOf(today));
  const assessments = await listAssessments(cls.id, term);
  const base = `/teacher/classes/${cls.id}/marks`;
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={`Marks for ${cls.name}`}
        subtitle="Marks add up to each learner's term report. The school office releases reports to parents."
        backHref={`/teacher/classes/${cls.id}`}
        actions={
          <Button asChild variant="soft">
            <Link href={`${base}/comments?term=${term}`}>
              <MessageSquareText aria-hidden className="size-4" />
              Report comments
            </Link>
          </Button>
        }
      />
      <TermTabs term={term} href={base} />
      {!cls.archived_at && <AssessmentForm key={term} classId={cls.id} term={term} today={today} subjects={[...new Set(assessments.map((a) => a.subject))].sort()} />}
      <Card title={`Term ${term}`}>
        {assessments.length === 0 ? (
          <p className="text-sm text-ink-muted">No marks yet.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-line" data-testid="assessment-list">
            {assessments.map((a) => (
              <li key={a.id}>
                <Link href={`${base}/${a.id}`} className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 hover:underline">
                  <span className="min-w-0">
                    <span className="block font-semibold [overflow-wrap:anywhere] text-ink">{`${a.subject}: ${a.title}`}</span>
                    <span className="text-sm text-ink-muted">{`${formatSchoolDate(a.date)}, out of ${a.outOf}`}</span>
                  </span>
                  {a.shared && <Chip tone="success">Parents can see it</Chip>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
