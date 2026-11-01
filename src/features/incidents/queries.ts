import "server-only";
import { isUuid } from "@/lib/ids";
import type { Tables } from "@/lib/database.types";
import { getProfile } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

export type Incident = Tables<"incidents">;
export type IncidentStatus = Incident["status"];
export type IncidentRow = Pick<Incident, "id" | "title" | "type" | "severity" | "status" | "occurred_at" | "updated_at"> & {
  studentName: string;
};
export type IncidentDetail = Incident & {
  studentName: string;
  reporterName: string | null;
  reviewerName: string | null;
  /** The school's observation type label, when one was chosen. */
  observationTypeLabel: string | null;
};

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
  if (!isUuid(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("incidents")
    .select(
      "*, students(first_name, last_name), reporter:profiles!incidents_reported_by_fkey(full_name), reviewer:profiles!incidents_reviewed_by_fkey(full_name), observation_types(label)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { students, reporter, reviewer, observation_types, ...incident } = data;
  return {
    ...incident,
    studentName: students ? `${students.first_name} ${students.last_name}` : "Unknown student",
    reporterName: reporter?.full_name ?? null,
    reviewerName: reviewer?.full_name ?? null,
    observationTypeLabel: observation_types?.label ?? null,
  };
}

/** Submitted incidents in the admin's school, oldest first. */
export async function listReviewQueue(): Promise<IncidentRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("incidents").select(ROW_SELECT).eq("status", "submitted").order("created_at");
  if (error) throw error;
  return (data ?? []).map(toRow);
}

/** All non-draft incidents in the admin's school (RLS hides drafts), newest first. */
export async function listSchoolIncidents(filter: IncidentStatus | "all" = "all"): Promise<IncidentRow[]> {
  const supabase = await createServerSupabase();
  let q = supabase.from("incidents").select(ROW_SELECT).order("updated_at", { ascending: false }).limit(200);
  if (filter !== "all") q = q.eq("status", filter);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []).map(toRow);
}

export type AuditEntry = { id: number; action: string; entity: string; createdAt: string; actorName: string | null; details: unknown };
export const AUDIT_PAGE_SIZE = 50;

export async function listAuditLog({ page }: { page: number }): Promise<AuditEntry[]> {
  const supabase = await createServerSupabase();
  const from = Math.max(0, page - 1) * AUDIT_PAGE_SIZE;
  const { data, error } = await supabase
    .from("audit_log")
    .select("id, action, entity, created_at, details, actor_id")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, from + AUDIT_PAGE_SIZE - 1);
  if (error) throw error;
  // audit_log.actor_id has no FK (entries outlive users), so resolve names separately.
  const actorIds = [...new Set((data ?? []).map((r) => r.actor_id).filter((id): id is string => !!id))];
  const { data: actors } = actorIds.length
    ? await supabase.from("profiles").select("id, full_name").in("id", actorIds)
    : { data: [] as { id: string; full_name: string }[] };
  const names = new Map((actors ?? []).map((a) => [a.id, a.full_name]));
  return (data ?? []).map((r) => ({
    id: r.id,
    action: r.action,
    entity: r.entity,
    createdAt: r.created_at,
    details: r.details,
    actorName: r.actor_id ? (names.get(r.actor_id) ?? "Former user") : "System",
  }));
}

export type AdminDashboard = {
  activeStudents: number;
  activeStaff: number;
  pendingInvites: number;
  awaitingReview: number;
  recentApproved: IncidentRow[];
};

export async function getAdminDashboard(): Promise<AdminDashboard> {
  const supabase = await createServerSupabase();
  const count = { count: "exact" as const, head: true };
  const [students, staff, invites, awaiting, recent] = await Promise.all([
    supabase.from("students").select("id", count).eq("status", "active"),
    supabase.from("profiles").select("id", count).in("role", ["teacher", "admin"]).eq("status", "active"),
    supabase.from("profiles").select("id", count).in("role", ["teacher", "admin"]).eq("status", "invited"),
    supabase.from("incidents").select("id", count).eq("status", "submitted"),
    supabase.from("incidents").select(ROW_SELECT).eq("status", "approved").order("reviewed_at", { ascending: false }).limit(5),
  ]);
  for (const r of [students, staff, invites, awaiting, recent]) if (r.error) throw r.error;
  return {
    activeStudents: students.count ?? 0,
    activeStaff: staff.count ?? 0,
    pendingInvites: invites.count ?? 0,
    awaitingReview: awaiting.count ?? 0,
    recentApproved: (recent.data ?? []).map(toRow),
  };
}
