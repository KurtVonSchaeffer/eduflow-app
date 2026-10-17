import "server-only";
import type { Tables } from "@/lib/database.types";
import { getProfile } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export type Incident = Tables<"incidents">;
export type IncidentStatus = Incident["status"];
export type IncidentRow = Pick<Incident, "id" | "title" | "type" | "severity" | "status" | "occurred_at" | "updated_at"> & {
  studentName: string;
};
export type IncidentDetail = Incident & { studentName: string; reporterName: string | null; reviewerName: string | null };

const ROW_SELECT = "id, title, type, severity, status, occurred_at, updated_at, students(first_name, last_name)";

function toRow(r: {
  id: string;
  title: string;
  type: Incident["type"];
  severity: Incident["severity"];
  status: IncidentStatus;
  occurred_at: string;
  updated_at: string;
  students: { first_name: string; last_name: string } | null;
}): IncidentRow {
  const { students, ...rest } = r;
  return { ...rest, studentName: students ? `${students.first_name} ${students.last_name}` : "Unknown student" };
}

/** Incidents the signed-in teacher reported, newest first. */
export async function listTeacherIncidents(filter: IncidentStatus | "all" = "all"): Promise<IncidentRow[]> {
  const profile = await getProfile();
  if (!profile) return [];
  const supabase = await createServerSupabase();
  let q = supabase.from("incidents").select(ROW_SELECT).eq("reported_by", profile.id).order("updated_at", { ascending: false });
  if (filter !== "all") q = q.eq("status", filter);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map(toRow);
}

/** Incidents for one student, as visible to the caller under RLS. */
export async function listIncidentsForStudent(studentId: string): Promise<IncidentRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("incidents")
    .select(ROW_SELECT)
    .eq("student_id", studentId)
    .order("occurred_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(toRow);
}

export async function getIncident(id: string): Promise<IncidentDetail | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("incidents")
    .select(
      "*, students(first_name, last_name), reporter:profiles!incidents_reported_by_fkey(full_name), reviewer:profiles!incidents_reviewed_by_fkey(full_name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { students, reporter, reviewer, ...incident } = data;
  return {
    ...incident,
    studentName: students ? `${students.first_name} ${students.last_name}` : "Unknown student",
    reporterName: reporter?.full_name ?? null,
    reviewerName: reviewer?.full_name ?? null,
  };
}
