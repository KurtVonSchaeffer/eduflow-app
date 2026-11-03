import "server-only";
import type { IncidentRow } from "@/features/incidents/queries";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import { phaseForGrade, startOfSchoolWeek, summariseGrades, type ObservationType, type Phase } from "./logic";

/** The caller's school phases (RLS: admins and teachers of that school), by first grade. */
export async function listPhases(): Promise<Phase[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("school_phases")
    .select("id, name, min_grade, max_grade, parent_wording_guidance")
    .order("min_grade");
  if (error) throw error;
  return (data ?? []).map((p) => ({
    id: p.id,
    name: p.name,
    minGrade: p.min_grade,
    maxGrade: p.max_grade,
    guidance: p.parent_wording_guidance,
  }));
}

/** All of the caller's school observation types, active or not, in position order. */
export async function listObservationTypes(): Promise<ObservationType[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("observation_types")
    .select("id, phase_id, label, category, position, active")
    .order("position")
    .order("label");
  if (error) throw error;
  return (data ?? []).map((t) => ({
    id: t.id,
    phaseId: t.phase_id,
    label: t.label,
    category: t.category,
    position: t.position,
    active: t.active,
  }));
}

/** The phase a learner is in (from their class's grade), or null. */
export async function phaseForStudent(studentId: string): Promise<Phase | null> {
  if (!isUuid(studentId)) return null;
  const supabase = await createServerSupabase();
  const [{ data: student, error }, phases] = await Promise.all([
    supabase.from("students").select("classes(grade)").eq("id", studentId).maybeSingle(),
    listPhases(),
  ]);
  if (error) throw error;
  return phaseForGrade(phases, student?.classes?.grade);
}

export type GradeHeadRow = { profileId: string; fullName: string; grade: number };

/** Grade heads of the admin's school, by grade then name. */
export async function listGradeHeads(): Promise<GradeHeadRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("grade_heads")
    .select("profile_id, grade, profiles(full_name)")
    .order("grade");
  if (error) throw error;
  return (data ?? [])
    .map((r) => ({ profileId: r.profile_id, grade: r.grade, fullName: r.profiles?.full_name ?? "Former teacher" }))
    .sort((a, b) => a.grade - b.grade || a.fullName.localeCompare(b.fullName));
}

/** Grades the signed-in teacher heads (RLS: their own rows only). */
export async function listMyHeadedGrades(): Promise<number[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("grade_heads").select("grade").order("grade");
  if (error) throw error;
  return (data ?? []).map((r) => r.grade);
}

export type GradeClass = { id: string; name: string; academicYear: string | null; learnerCount: number };
export type GradeDashboard = { grade: number; classes: GradeClass[]; awaitingReview: IncidentRow[]; approvedThisWeek: IncidentRow[] };

/** One grade's classes and incidents, as a grade head may read them (RLS: heads_grade). */
export async function getGradeDashboard(grade: number, now = new Date()): Promise<GradeDashboard> {
  const supabase = await createServerSupabase();
  const { data: classes, error } = await supabase
    .from("classes")
    .select("id, name, academic_year, students(count)")
    .eq("grade", grade)
    .is("archived_at", null)
    .eq("students.status", "active")
    .order("name");
  if (error) throw error;
  const classIds = (classes ?? []).map((c) => c.id);

  let awaitingReview: IncidentRow[] = [];
  let approvedThisWeek: IncidentRow[] = [];
  if (classIds.length > 0) {
    const select = "id, title, type, severity, status, occurred_at, updated_at, students!inner(first_name, last_name, class_id)";
    const [awaiting, approved] = await Promise.all([
      supabase.from("incidents").select(select).eq("status", "submitted").in("students.class_id", classIds).order("created_at"),
      supabase
        .from("incidents")
        .select(select)
        .eq("status", "approved")
        .gte("reviewed_at", startOfSchoolWeek(now))
        .in("students.class_id", classIds)
        .order("reviewed_at", { ascending: false }),
    ]);
    if (awaiting.error) throw awaiting.error;
    if (approved.error) throw approved.error;
    const toRow = ({ students, ...r }: NonNullable<typeof awaiting.data>[number]): IncidentRow => ({
      ...r,
      studentName: `${students.first_name} ${students.last_name}`,
    });
    awaitingReview = (awaiting.data ?? []).map(toRow);
    approvedThisWeek = (approved.data ?? []).map(toRow);
  }

  return {
    grade,
    classes: (classes ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      academicYear: c.academic_year,
      learnerCount: c.students?.[0]?.count ?? 0,
    })),
    awaitingReview,
    approvedThisWeek,
  };
}

/** Everything the admin grades overview needs, summarised per grade (RLS: the admin's school). */
export async function getGradesOverview(now = new Date()) {
  const supabase = await createServerSupabase();
  const [classes, awaiting, approved, phases, heads] = await Promise.all([
    supabase.from("classes").select("id, grade, students(count)").is("archived_at", null).eq("students.status", "active"),
    supabase.from("incidents").select("students!inner(class_id)").eq("status", "submitted"),
    supabase.from("incidents").select("students!inner(class_id)").eq("status", "approved").gte("reviewed_at", startOfSchoolWeek(now)),
    listPhases(),
    listGradeHeads(),
  ]);
  if (classes.error) throw classes.error;
  if (awaiting.error) throw awaiting.error;
  if (approved.error) throw approved.error;
  const classIds = (rows: { students: { class_id: string | null } }[] | null) =>
    (rows ?? []).flatMap((r) => (r.students.class_id ? [r.students.class_id] : []));
  return summariseGrades({
    phases,
    classes: (classes.data ?? []).map((c) => ({ id: c.id, grade: c.grade, learnerCount: c.students?.[0]?.count ?? 0 })),
    awaitingClassIds: classIds(awaiting.data),
    approvedClassIds: classIds(approved.data),
    heads,
  });
}
