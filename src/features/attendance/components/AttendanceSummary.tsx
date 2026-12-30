import { EmptyState } from "@/components/ui/empty-state";
import { countStatuses, formatSchoolDate, STATUS_LABEL, type AttendanceStatus } from "@/features/attendance/logic";
import type { LearnerAttendanceRow } from "@/features/attendance/queries";
import type { ReactNode } from "react";
import { StatusPill } from "./RegisterForm";
import { getT } from "@/lib/i18n/server";

const COUNT_ORDER: AttendanceStatus[] = ["present", "absent", "late", "excused"];

/** Counts for a period, e.g. "This year": Present 40, Absent 2, Late 1, Excused 0. */
export async function AttendanceCounts({ rows, statuses = COUNT_ORDER, testId }: { rows: LearnerAttendanceRow[]; statuses?: AttendanceStatus[]; testId?: string }) {
  const t = await getT();
  const counts = countStatuses(rows);
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid={testId}>
      {statuses.map((s) => (
        <div key={s} className="rounded-field bg-surface-muted px-3 py-2">
          <dt className="text-xs font-semibold text-ink-muted">{t(STATUS_LABEL[s])}</dt>
          <dd className="font-headline text-2xl font-extrabold text-ink tabular-nums">{counts[s]}</dd>
        </div>
      ))}
    </dl>
  );
}

/** One line per day, newest first. `showNotes` is for staff only; `actionFor` adds a control to each day. */
export async function AttendanceDayList({ rows, showNotes, emptyText, actionFor }: { rows: LearnerAttendanceRow[]; showNotes: boolean; emptyText: string; actionFor?: (date: string) => ReactNode }) {
  if (rows.length === 0) return <p className="text-sm text-ink-muted">{emptyText}</p>;
  const t = await getT();
  return (
    <ul className="flex flex-col divide-y divide-line">
      {rows.map((r) => (
        <li key={r.date} className="flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
          <span className="min-w-0">
            <span className="block text-sm font-medium text-ink">{formatSchoolDate(r.date, t.language)}</span>
            {showNotes && r.note && <span className="block text-xs [overflow-wrap:anywhere] text-ink-muted">{r.note}</span>}
            {actionFor?.(r.date)}
          </span>
          <StatusPill status={r.status} />
        </li>
      ))}
    </ul>
  );
}

/** Parent view: absences and late arrivals since `from`, with counts. Notes are not shown. */
export async function ParentAttendanceSection({ rows, firstName, actionFor }: { rows: LearnerAttendanceRow[]; firstName: string; actionFor?: (date: string) => ReactNode }) {
  const t = await getT();
  const missed = rows.filter((r) => r.status === "absent" || r.status === "late" || r.status === "excused");
  return (
    <section className="flex flex-col gap-3" data-testid="parent-attendance">
      <h2 className="font-headline text-lg font-bold text-ink">{t("Attendance this year")}</h2>
      {rows.length === 0 ? (
        <EmptyState illustration="check" title={t("No attendance recorded yet")} body={t("When {name}'s class register is taken, it shows here.", { name: firstName })} />
      ) : (
        <div className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card">
          <AttendanceCounts rows={rows} statuses={["absent", "late", "excused"]} testId="parent-attendance-counts" />
          <AttendanceDayList rows={missed} showNotes={false} emptyText={t("{name} has not been absent or late this year.", { name: firstName })} actionFor={actionFor} />
        </div>
      )}
    </section>
  );
}
