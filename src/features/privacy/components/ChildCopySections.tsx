import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import type { AbsenceReport } from "@/features/absences/queries";
import type { Attachment } from "@/features/attachments/queries";
import { attachmentHref, isImageMime } from "@/features/attachments/rules";
import { formatSchoolDate, STATUS_LABEL } from "@/features/attendance/logic";
import { FeeStatement } from "@/features/fees/components/FeeStatement";
import type { FeeEntry } from "@/features/fees/queries";
import type { ChildUpdate } from "@/features/guardians/queries";
import { CareReadOnly } from "@/features/learner-care/components/CareDisplay";
import type { LearnerCare } from "@/features/learner-care/queries";
import type { ReportCard } from "@/features/marks/queries";
import type { ChildCopy } from "@/features/privacy/queries";
import { formatDate, formatDateTime } from "@/lib/format";
import { getT } from "@/lib/i18n/server";

export type ChildCopySectionsProps = {
  copy: ChildCopy;
  className: string | null;
  updates: ChildUpdate[];
  files: Map<string, Attachment[]>;
  photos: Attachment[];
  absences: AbsenceReport[];
  reports: ReportCard[];
  fees: FeeEntry[];
  care: LearnerCare;
};

/** Everything a parent may see about their child, laid out to be printed or saved. */
export async function ChildCopySections({ copy, className, updates, files, photos, absences, reports, fees, care }: ChildCopySectionsProps) {
  const t = await getT();
  return (
    <>
      <Card title={t("Details")}>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
          <Fact label={t("Admission number")}>{copy.admissionNumber}</Fact>
          <Fact label={t("Date of birth")}>{copy.dateOfBirth ? formatDate(copy.dateOfBirth, t.language) : t("Not recorded")}</Fact>
          <Fact label={t("Class")}>{className ?? t("Not assigned")}</Fact>
          <Fact label={t("You accepted the privacy policy")}>{copy.acceptedAt ? formatDate(copy.acceptedAt, t.language) : t("Not yet")}</Fact>
        </dl>
      </Card>
      <Card title={t("Contacts and medical")}><CareReadOnly contacts={care.contacts} medical={care.medical} /></Card>
      <Rows title={t("Updates from school")} empty={t("No updates.")} rows={updates.map((u) => ({
        id: u.id, date: formatDate(u.occurredAt, t.language), title: u.title, body: u.summary, more: <Files files={files.get(u.id) ?? []} />,
      }))} />
      <Rows title={t("Messages")} empty={t("No messages.")} rows={copy.messages.map((m) => ({ id: m.id, date: formatDateTime(m.createdAt, t.language), title: m.senderName, body: m.body }))} />
      <Card title={t("Photos")}>{photos.length > 0 ? <Files files={photos} /> : <p className="text-sm text-ink-muted">{t("No photos.")}</p>}</Card>
      <Rows title={t("Marks")} empty={t("No marks shared.")} rows={copy.marks.map((m) => ({ id: m.id, date: formatSchoolDate(m.date, t.language), title: `${m.subject}: ${m.title}`, body: `${m.mark} / ${m.outOf}` }))} />
      <Rows title={t("Report cards")} empty={t("No report cards.")} rows={reports.map((r) => ({
        id: r.id, date: t("Term {term}, {year}", { term: r.term, year: r.academicYear }), title: r.className,
        body: [...r.subjects.map((s) => `${s.subject}: ${s.percent}%`), r.comment].filter(Boolean).join("\n"),
      }))} />
      <Rows title={t("Attendance")} empty={t("No attendance recorded.")} rows={copy.attendance.map((a) => ({ id: a.id, date: formatSchoolDate(a.date, t.language), title: t(STATUS_LABEL[a.status]) }))} />
      <Rows title={t("Absences reported by parents")} empty={t("None.")} rows={absences.map((a) => ({
        id: a.id, date: formatSchoolDate(a.fromDate, t.language), title: a.toDate === a.fromDate ? t("One day") : t("Until {date}", { date: formatSchoolDate(a.toDate, t.language) }), body: a.reason,
      }))} />
      <Rows title={t("Permission slips")} empty={t("None answered.")} rows={copy.slips.map((s) => ({
        id: s.id, date: formatSchoolDate(s.onDate, t.language), title: s.title,
        body: t(s.allowed ? "Yes, answered {date}" : "No, answered {date}", { date: formatDateTime(s.answeredAt, t.language) }),
      }))} />
      <Card title={t("School fees")}>{fees.length > 0 ? <FeeStatement entries={fees} /> : <p className="text-sm text-ink-muted">{t("Nothing charged.")}</p>}</Card>
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="font-semibold [overflow-wrap:anywhere] text-ink">{children}</dd>
    </div>
  );
}

type Row = { id: string; date: string; title: string; body?: string; more?: ReactNode };

function Rows({ title, empty, rows }: { title: string; empty: string; rows: Row[] }) {
  return (
    <Card title={title}>
      {rows.length === 0 ? (
        <p className="text-sm text-ink-muted">{empty}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="grid gap-x-6 gap-y-1 py-2 text-sm sm:grid-cols-[11rem_1fr] print:grid-cols-[11rem_1fr]">
              <p className="text-ink-muted">{r.date}</p>
              <div className="flex min-w-0 flex-col gap-1 [overflow-wrap:anywhere] text-ink">
                <p className="font-semibold">{r.title}</p>
                {r.body && <p className="whitespace-pre-wrap">{r.body}</p>}
                {r.more}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** Photos in full, so they are in the saved copy; documents as links. */
async function Files({ files }: { files: Attachment[] }) {
  const t = await getT();
  if (files.length === 0) return null;
  return (
    <ul className="grid grid-cols-2 gap-3">
      {files.map((f) => (
        <li key={f.id} className="min-w-0 break-inside-avoid text-sm">
          {isImageMime(f.mimeType) ? (
            <>
              {/* The route redirects to a signed URL that next/image cannot optimise. Not lazy: printing would leave it out. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={attachmentHref(f.id)} alt={f.fileName} className="w-full rounded-field" />
              <p className="mt-1 text-ink-muted">{formatDate(f.createdAt, t.language)}</p>
            </>
          ) : (
            <a href={attachmentHref(f.id, true)} className="font-semibold [overflow-wrap:anywhere] text-ink underline underline-offset-2">{f.fileName}</a>
          )}
        </li>
      ))}
    </ul>
  );
}
