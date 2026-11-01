import { formatGrade } from "@/features/classes/grade";
import { parseIsoDate } from "@/features/incidents/filters";
import { sastDateTime, toCsv } from "@/features/incidents/csv";
import { isUuid } from "@/lib/ids";
import { addDays, STATUS_LABEL, type AttendanceStatus } from "./logic";

export const ATTENDANCE_EXPORT_CAP = 20_000;
/** Longest date range one export may cover. */
export const MAX_EXPORT_DAYS = 400;

export type AttendanceExportFilters = { from: string; to: string; classId: string | null };

export type ParsedExportFilters = { ok: true; filters: AttendanceExportFilters } | { ok: false; error: string };

/**
 * `?from=&to=&classId=` for the attendance export. Dates default to today; `to` may not be after
 * today or before `from`, and the range is at most 400 days. A bad class id is an error.
 */
export function parseAttendanceExportFilters(params: URLSearchParams, today: string): ParsedExportFilters {
  const rawFrom = params.get("from") || today;
  const rawTo = params.get("to") || today;
  const from = parseIsoDate(rawFrom);
  const to = parseIsoDate(rawTo);
  if (!from || !to) return { ok: false, error: "Choose dates in the form YYYY-MM-DD." };
  if (to > today) return { ok: false, error: "The end date can't be in the future." };
  if (from > to) return { ok: false, error: "The start date must not be after the end date." };
  if (from < addDays(to, -MAX_EXPORT_DAYS)) return { ok: false, error: `Choose a range of up to ${MAX_EXPORT_DAYS} days.` };
  const rawClass = params.get("classId") || null;
  if (rawClass && !isUuid(rawClass)) return { ok: false, error: "That class could not be found." };
  return { ok: true, filters: { from, to, classId: rawClass ? rawClass.toLowerCase() : null } };
}

export const ATTENDANCE_EXPORT_HEADER = [
  "Date",
  "Learner",
  "Admission number",
  "Class",
  "Grade",
  "Status",
  "Note",
  "Recorded by",
  "Recorded at",
] as const;

export type ExportAttendance = {
  date: string;
  status: AttendanceStatus;
  note: string | null;
  recorded_at: string;
  students: { first_name: string; last_name: string; admission_number: string } | null;
  classes: { name: string; grade: number | null } | null;
  recorder: { full_name: string } | null;
};

export function attendanceExportRow(a: ExportAttendance): string[] {
  const s = a.students;
  return [
    a.date,
    s ? `${s.first_name} ${s.last_name}` : "",
    s?.admission_number ?? "",
    a.classes?.name ?? "",
    formatGrade(a.classes?.grade) ?? "",
    STATUS_LABEL[a.status] ?? a.status,
    a.note ?? "",
    a.recorder?.full_name ?? "",
    sastDateTime(a.recorded_at),
  ];
}

export function attendanceToCsv(rows: readonly ExportAttendance[]): string {
  return toCsv([[...ATTENDANCE_EXPORT_HEADER], ...rows.map(attendanceExportRow)]);
}

export function attendanceExportFilename(filters: AttendanceExportFilters): string {
  return filters.from === filters.to
    ? `eduflow-attendance-${filters.from}.csv`
    : `eduflow-attendance-${filters.from}-to-${filters.to}.csv`;
}
