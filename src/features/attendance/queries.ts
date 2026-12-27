import "server-only";
import { listClasses } from "@/features/classes/queries";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import { ATTENDANCE_EXPORT_CAP, type AttendanceExportFilters, type ExportAttendance } from "./csv";
import { countStatuses, reasonsByLearner, type AttendanceStatus, type StatusCounts } from "./logic";

/** PostgREST returns at most this many rows per request (supabase/config.toml max_rows). */
const CHUNK = 1000;

export type RegisterLearner = {
  id: string;
  firstName: string;
  lastName: string;
  admissionNumber: string;
  status: AttendanceStatus | null;
  note: string;
  /** The reason a parent gave for the learner being away that day ("" when none), or null when not reported. */
  reportedAway: string | null;
};

export type Register = {
  classId: string;
  className: string;
  archived: boolean;
  /** The viewer is the homeroom teacher or an assigned teacher. */
  teachesClass: boolean;
  learners: RegisterLearner[];
  /** Latest save for this class and date, or null when the register has not been taken. */
  savedAt: string | null;
  savedBy: string | null;
};

/** One class's register for a date (RLS decides whether the caller can see the class). */
export async function getRegister(classId: string, date: string, viewerId: string): Promise<Register | null> {
  if (!isUuid(classId)) return null;
  const supabase = await createServerSupabase();
  const { data: cls, error } = await supabase
    .from("classes")
    .select("id, name, archived_at, homeroom_teacher_id, class_teachers(teacher_id), students(id, first_name, last_name, admission_number, status)")
    .eq("id", classId)
    .maybeSingle();
  if (error) throw error;
  if (!cls) return null;

  const [{ data: rows, error: rowsError }, { data: reports, error: reportsError }] = await Promise.all([
    supabase
      .from("attendance")
      .select("student_id, status, note, recorded_at, recorder:profiles!attendance_recorded_by_fkey(full_name)")
      .eq("class_id", classId)
      .eq("date", date)
      .order("recorded_at", { ascending: false })
      .limit(CHUNK),
    supabase
      .from("absence_reports")
      .select("student_id, reason, students!inner(class_id)")
      .eq("students.class_id", classId)
      .lte("from_date", date)
      .gte("to_date", date)
      .order("from_date"),
  ]);
  if (rowsError) throw rowsError;
  if (reportsError) throw reportsError;
  const reasons = reasonsByLearner(reports);
  const byStudent = new Map((rows ?? []).map((r) => [r.student_id, r]));

  const learners = (cls.students ?? [])
    .filter((s) => s.status === "active")
    .map((s) => {
      const r = byStudent.get(s.id);
      return {
        id: s.id,
        firstName: s.first_name,
        lastName: s.last_name,
        admissionNumber: s.admission_number,
        status: r?.status ?? null,
        note: r?.note ?? "",
        reportedAway: reasons.get(s.id) ?? null,
      };
    })
    .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));

  const latest = rows?.[0];
  return {
    classId: cls.id,
    className: cls.name,
    archived: cls.archived_at !== null,
    teachesClass: cls.homeroom_teacher_id === viewerId || (cls.class_teachers ?? []).some((t) => t.teacher_id === viewerId),
    learners,
    savedAt: latest?.recorded_at ?? null,
    savedBy: latest?.recorder?.full_name ?? null,
  };
}

async function rowsForDate(date: string, classIds?: readonly string[]): Promise<{ class_id: string; status: AttendanceStatus }[]> {
  const supabase = await createServerSupabase();
  const out: { class_id: string; status: AttendanceStatus }[] = [];
  for (let from = 0; ; from += CHUNK) {
    let query = supabase.from("attendance").select("class_id, status").eq("date", date);
    if (classIds) query = query.in("class_id", [...classIds]);
    const { data, error } = await query.order("id").range(from, from + CHUNK - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if ((data ?? []).length < CHUNK) return out;
  }
}

/** Ids of the given classes whose register for `date` has been saved. */
export async function takenClassIds(classIds: readonly string[], date: string): Promise<Set<string>> {
  if (classIds.length === 0) return new Set();
  return new Set((await rowsForDate(date, classIds)).map((r) => r.class_id));
}

export type ClassAttendance = { id: string; name: string; grade: number | null; learnerCount: number; taken: boolean; counts: StatusCounts };

/** Every active class of the admin's school with its register status for `date`. */
export async function listAttendanceOverview(date: string): Promise<ClassAttendance[]> {
  const [classes, rows] = await Promise.all([listClasses(), rowsForDate(date)]);
  const byClass = new Map<string, { status: AttendanceStatus }[]>();
  for (const r of rows) {
    const list = byClass.get(r.class_id) ?? [];
    list.push(r);
    byClass.set(r.class_id, list);
  }
  return classes.map((c) => {
    const list = byClass.get(c.id) ?? [];
    return { id: c.id, name: c.name, grade: c.grade, learnerCount: c.studentCount, taken: list.length > 0, counts: countStatuses(list) };
  });
}

export type LearnerAttendanceRow = { date: string; status: AttendanceStatus; note: string | null; className: string | null };

/** A learner's attendance since `from` (inclusive), newest first (RLS: admins, their teachers, their parents). */
export async function listLearnerAttendance(studentId: string, from: string): Promise<LearnerAttendanceRow[]> {
  if (!isUuid(studentId)) return [];
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("attendance")
    .select("date, status, note, classes(name)")
    .eq("student_id", studentId)
    .gte("date", from)
    .order("date", { ascending: false })
    .limit(400);
  if (error) throw error;
  return (data ?? []).map((r) => ({ date: r.date, status: r.status, note: r.note, className: r.classes?.name ?? null }));
}

export type ExportResult = { ok: true; rows: ExportAttendance[] } | { ok: false; count: number };

/** Attendance rows for the CSV export, by date then class and learner, or the count when over the cap. */
export async function fetchAttendanceForExport(filters: AttendanceExportFilters): Promise<ExportResult> {
  const supabase = await createServerSupabase();
  let headQuery = supabase
    .from("attendance")
    .select("id", { count: "exact", head: true })
    .gte("date", filters.from)
    .lte("date", filters.to);
  if (filters.classId) headQuery = headQuery.eq("class_id", filters.classId);
  const head = await headQuery;
  if (head.error) throw head.error;
  const count = head.count ?? 0;
  if (count > ATTENDANCE_EXPORT_CAP) return { ok: false, count };

  const select =
    "id, date, status, note, recorded_at, students(first_name, last_name, admission_number), classes(name, grade), recorder:profiles!attendance_recorded_by_fkey(full_name)";
  const rows: ExportAttendance[] = [];
  for (let from = 0; from < count; from += CHUNK) {
    let query = supabase.from("attendance").select(select).gte("date", filters.from).lte("date", filters.to);
    if (filters.classId) query = query.eq("class_id", filters.classId);
    const { data, error } = await query
      .order("date", { ascending: true })
      .order("class_id")
      .order("student_id")
      .range(from, from + CHUNK - 1);
    if (error) throw error;
    const chunk = (data ?? []) as unknown as ExportAttendance[];
    rows.push(...chunk);
    if (chunk.length < CHUNK) break;
  }
  return { ok: true, rows: rows.slice(0, ATTENDANCE_EXPORT_CAP) };
}
