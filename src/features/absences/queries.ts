import "server-only";
import { allRows, PAGE } from "@/lib/all-rows";
import { createServerSupabase } from "@/lib/supabase/server";

export type AbsenceReport = { id: string; fromDate: string; toDate: string; reason: string; reportedBy: string | null };

/** Reports for one learner that are not over yet, soonest first (RLS: the learner's parents and staff). */
export async function listUpcomingAbsences(studentId: string, today: string): Promise<AbsenceReport[]> {
  const supabase = await createServerSupabase();
  const reports = await allRows((after) =>
    supabase.from("absence_reports").select("id, from_date, to_date, reason, reported_by").eq("student_id", studentId).gte("to_date", today).gt("id", after).order("id").limit(PAGE),
  );
  return reports.toSorted((a, b) => a.from_date.localeCompare(b.from_date)).map((r) => ({ id: r.id, fromDate: r.from_date, toDate: r.to_date, reason: r.reason, reportedBy: r.reported_by }));
}

export type ReportedAway = { id: string; name: string; className: string | null; reason: string };

/** Learners whose parents said they would be away on `date` (RLS: the admin's school). */
export async function listReportedAway(date: string): Promise<ReportedAway[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("absence_reports")
    .select("id, reason, students!inner(first_name, last_name, status, classes(name))")
    .eq("students.status", "active")
    .lte("from_date", date)
    .gte("to_date", date)
    .order("created_at");
  if (error) throw error;
  return (data ?? []).map((r) => ({
    id: r.id,
    name: `${r.students.first_name} ${r.students.last_name}`,
    className: r.students.classes?.name ?? null,
    reason: r.reason,
  }));
}
