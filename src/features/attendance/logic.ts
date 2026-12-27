/** Pure attendance helpers (no server imports): statuses, school dates, counts. */
import { parseIsoDate } from "@/features/incidents/filters";
import type { Database } from "@/lib/database.types";
import { dateIn } from "@/lib/format";
import type { Label, Language } from "@/lib/i18n";

export type AttendanceStatus = Database["public"]["Enums"]["attendance_status"];

/** Tap order on the register: Present → Absent → Late → Excused → Present. */
export const ATTENDANCE_STATUSES: readonly AttendanceStatus[] = ["present", "absent", "late", "excused"];

export const STATUS_LABEL = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
} as const satisfies Record<AttendanceStatus, Label>;

export const NOTE_MAX = 200;
export const REGISTER_MAX_ROWS = 2000;
/** Days of history shown on a learner's page (Monday to Friday only). */
export const HISTORY_SCHOOL_DAYS = 30;
/** "This year" on the parent page: since 1 January, at most this many days back. */
export const YEAR_MAX_DAYS = 120;

/** Each learner's reported reasons as one text ("" when none was given): parents can report overlapping absences. */
export function reasonsByLearner(reports: readonly { student_id: string; reason: string }[]): Map<string, string> {
  const ids = [...new Set(reports.map((r) => r.student_id))];
  return new Map(
    ids.map((id) => [id, [...new Set(reports.filter((r) => r.student_id === id && r.reason).map((r) => r.reason))].join("; ")]),
  );
}

export function isAttendanceStatus(value: unknown): value is AttendanceStatus {
  return typeof value === "string" && (ATTENDANCE_STATUSES as readonly string[]).includes(value);
}

export function nextStatus(status: AttendanceStatus): AttendanceStatus {
  const i = ATTENDANCE_STATUSES.indexOf(status);
  return ATTENDANCE_STATUSES[(i + 1) % ATTENDANCE_STATUSES.length];
}

const SAST_OFFSET_MS = 2 * 3_600_000; // Africa/Johannesburg is UTC+2 all year.
const DAY_MS = 86_400_000;

/** Today's date in South Africa, "YYYY-MM-DD". */
export function sastToday(now: Date): string {
  return new Date(now.getTime() + SAST_OFFSET_MS).toISOString().slice(0, 10);
}

/** "HH:MM" in South African time. */
export function sastTime(iso: string): string {
  return new Date(new Date(iso).getTime() + SAST_OFFSET_MS).toISOString().slice(11, 16);
}

/** `date` (YYYY-MM-DD) moved by `days`. */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday. */
function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function isWeekend(date: string): boolean {
  const d = weekday(date);
  return d === 0 || d === 6;
}

/** The first of the last `count` weekdays up to and including `today`. */
export function schoolDaysBack(today: string, count: number): string {
  let date = today;
  let seen = isWeekend(date) ? 0 : 1;
  while (seen < count) {
    date = addDays(date, -1);
    if (!isWeekend(date)) seen++;
  }
  return date;
}

/** Start of "this year" for parents: 1 January (SAST), but never more than 120 days back. */
export function yearStart(today: string): string {
  const jan1 = `${today.slice(0, 4)}-01-01`;
  const floor = addDays(today, -YEAR_MAX_DAYS);
  return jan1 > floor ? jan1 : floor;
}

/**
 * The register date from `?date=`: a real date not after today, else today.
 * Teachers may look back; only today is editable (canEditRegister).
 */
export function registerDate(raw: string | string[] | undefined, today: string): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  const date = parseIsoDate(value);
  if (!date || date > today || date < "2000-01-01") return today;
  return date;
}

/** Teachers change only today's register; admins any day up to today. Archived classes are read-only. */
export function canEditRegister(role: "admin" | "teacher", date: string, today: string, archived: boolean): boolean {
  if (archived || date > today) return false;
  return role === "admin" || date === today;
}

export type StatusCounts = Record<AttendanceStatus, number> & { total: number };

export function countStatuses(rows: ReadonlyArray<{ status: AttendanceStatus }>): StatusCounts {
  const counts: StatusCounts = { present: 0, absent: 0, late: 0, excused: 0, total: 0 };
  for (const r of rows) {
    counts[r.status]++;
    counts.total++;
  }
  return counts;
}

/** "Mon, 2 Nov 2026" for a YYYY-MM-DD date. */
export function formatSchoolDate(date: string, language: Language = "en"): string {
  const english = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short", year: "numeric" })
    .format(new Date(`${date}T00:00:00Z`));
  return dateIn(language, english);
}

export type RegisterRowInput = { studentId: string; status: AttendanceStatus; note: string };

/** Payload for save_register: trimmed notes, empty notes left out. */
export function registerPayload(rows: readonly RegisterRowInput[]): { student_id: string; status: AttendanceStatus; note?: string }[] {
  return rows.map((r) => {
    const note = r.note.trim();
    return note ? { student_id: r.studentId, status: r.status, note } : { student_id: r.studentId, status: r.status };
  });
}
