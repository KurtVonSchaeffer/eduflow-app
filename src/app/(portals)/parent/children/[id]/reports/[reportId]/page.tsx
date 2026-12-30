import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { getChild } from "@/features/guardians/queries";
import { PrintButton } from "@/features/marks/components/PrintButton";
import { achievementLevel } from "@/features/marks/logic";
import { listReportCards } from "@/features/marks/queries";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { translatorOf } from "@/lib/i18n";

export default async function ReportCardPage({ params }: { params: Promise<{ id: string; reportId: string }> }) {
  const [{ id, reportId }, me] = await Promise.all([params, requireRole("parent")]);
  const child = await getChild(id); // RLS: only the parent's own children
  if (!child) notFound();
  const [reports, school] = await Promise.all([listReportCards(child.id), me.school_id ? getSchool(me.school_id) : null]);
  const report = reports.find((r) => r.id === reportId);
  if (!report) notFound();
  const t = translatorOf(me);
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={`${child.firstName} ${child.lastName}`}
        subtitle={t("{school} report, term {term}, {year}. Class: {className}.", {
          school: school?.name ?? t("School"),
          term: report.term,
          year: report.academicYear,
          className: report.className,
        })}
        backHref={`/parent/children/${child.id}`}
      />
      <Card>
        <table className="w-full text-left text-sm" data-testid="report-card">
          <thead className="text-ink-muted">
            <tr>
              <th scope="col" className="pb-2 font-semibold">{t("Subject")}</th>
              <th scope="col" className="pb-2 text-right font-semibold">{t("Mark")}</th>
              <th scope="col" className="pb-2 pl-6 font-semibold">{t("Level")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line text-ink">
            {report.subjects.map((s) => {
              const { level, label } = achievementLevel(s.percent);
              return (
                <tr key={s.subject}>
                  <th scope="row" className="py-3 font-semibold [overflow-wrap:anywhere]">{s.subject}</th>
                  <td className="py-3 text-right tabular-nums">{s.percent}%</td>
                  <td className="py-3 pl-6">{`${level}, ${t(label)}`}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      {report.comment && (
        <Card title={t("Teacher's comment")}>
          <p className="[overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{report.comment}</p>
        </Card>
      )}
      <p className="text-sm text-ink-muted">{t("Released by the school on {date}.", { date: formatDate(report.releasedAt, t.language) })}</p>
      <PrintButton />
    </div>
  );
}
