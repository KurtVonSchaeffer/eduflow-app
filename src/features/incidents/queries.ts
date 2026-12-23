import "server-only";
import { isUuid } from "@/lib/ids";
import type { Tables } from "@/lib/database.types";
import { getProfile } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { applyIncidentFilters, INCIDENT_PAGE_SIZE, studentEmbed, type IncidentFilters } from "./filters";
import { listSchoolGradeOptions } from "@/features/classes/queries";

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

export type FilteredIncidents = { rows: IncidentRow[]; total: number };

/**
 * One page of incidents matching `filters`. Admins see their school (RLS hides drafts); teachers
 * only ever see the entries they reported. `order: "queue"` is the review queue (oldest first).
 */
export async function listFilteredIncidents(
  filters: IncidentFilters,
  { scope, order }: { scope: "admin" | "teacher"; order: "queue" | "recent" },
): Promise<FilteredIncidents> {
  const supabase = await createServerSupabase();
  let reporter: string | null = null;
  if (scope === "teacher") {
    const profile = await getProfile();
    if (!profile) return { rows: [], total: 0 };
    reporter = profile.id;
  }
  const filtered = (select: string, options: { count: "exact"; head?: boolean }) => {
    const q = applyIncidentFilters(supabase.from("incidents").select(select, options), filters);
    return reporter ? q.eq("reported_by", reporter) : q;
  };
  const select = `id, title, type, severity, status, occurred_at, updated_at, ${studentEmbed(filters, "first_name, last_name")}`;
  let q = filtered(select, { count: "exact" });
  q = order === "queue"
    ? q.order("created_at", { ascending: true }).order("id")
    : q.order("updated_at", { ascending: false }).order("id");
  const from = (filters.page - 1) * INCIDENT_PAGE_SIZE;
  const { data, error, count } = await q.range(from, from + INCIDENT_PAGE_SIZE - 1);
  if (error?.code === "PGRST103") {
    // A page past the end (e.g. after narrowing the filters): show no rows but the real total.
    const head = await filtered("id", { count: "exact", head: true });
    if (head.error) throw head.error;
    return { rows: [], total: head.count ?? 0 };
  }
  if (error) throw error;
  const rows = (data ?? []) as unknown as Parameters<typeof toRow>[0][];
  return { rows: rows.map(toRow), total: count ?? 0 };
}

export type IncidentFilterOptions = {
  classes: { id: string; name: string }[];
  observationTypes: { id: string; label: string }[];
  grades: { value: number; label: string }[];
};

/** Classes and observation types for the filter form (whatever the caller can read under RLS). */
export async function listIncidentFilterOptions(): Promise<IncidentFilterOptions> {
  const supabase = await createServerSupabase();
  const [classes, types, grades] = await Promise.all([
    supabase.from("classes").select("id, name").is("archived_at", null).order("name"),
    supabase.from("observation_types").select("id, label").order("position").order("label"),
    listSchoolGradeOptions(),
  ]);
  if (classes.error) throw classes.error;
  if (types.error) throw types.error;
  return { classes: classes.data ?? [], observationTypes: types.data ?? [], grades };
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
