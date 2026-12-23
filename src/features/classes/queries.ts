import "server-only";
import { isUuid } from "@/lib/ids";
import type { Tables } from "@/lib/database.types";
import { createServerSupabase } from "@/lib/supabase/server";

export type ClassRecord = Tables<"classes">;
export type ClassRow = ClassRecord & { teacherNames: string[]; studentCount: number };
export type StudentSummary = { id: string; firstName: string; lastName: string; admissionNumber: string; classId: string | null };
export type TeacherOption = { id: string; fullName: string };

function toSummary(s: { id: string; first_name: string; last_name: string; admission_number: string; class_id: string | null }): StudentSummary {
  return { id: s.id, firstName: s.first_name, lastName: s.last_name, admissionNumber: s.admission_number, classId: s.class_id };
}

/**
 * Classes visible to the caller (admins: whole school; teachers: their own, via RLS).
 * Active classes by default; `archived: true` lists only archived ones (after a year-end rollover).
 * Student counts are active learners only.
 */
export async function listClasses({ archived = false }: { archived?: boolean } = {}): Promise<ClassRow[]> {
  const supabase = await createServerSupabase();
  const base = supabase
    .from("classes")
    .select("*, class_teachers(profiles(full_name)), students(count)")
    .eq("students.status", "active");
  const { data, error } = await (archived ? base.not("archived_at", "is", null) : base.is("archived_at", null))
    .order("academic_year", { ascending: false })
    .order("name");
  if (error) throw error;
  return (data ?? []).map(({ class_teachers, students, ...c }) => ({
    ...c,
    teacherNames: (class_teachers ?? []).map((t) => t.profiles?.full_name).filter((n): n is string => !!n),
    studentCount: students?.[0]?.count ?? 0,
  }));
}

/**
 * Ids of the classes the signed-in teacher teaches (class_teachers or homeroom).
 * Grade heads can also read other classes in their grade, so "my" views filter by these.
 */
async function taughtClassIds(): Promise<string[]> {
  const supabase = await createServerSupabase();
  const { data: userData } = await supabase.auth.getUser();
  const uid = userData.user?.id;
  if (!uid) return [];
  const [assigned, homeroom] = await Promise.all([
    supabase.from("class_teachers").select("class_id").eq("teacher_id", uid),
    supabase.from("classes").select("id").eq("homeroom_teacher_id", uid).is("archived_at", null),
  ]);
  if (assigned.error) throw assigned.error;
  if (homeroom.error) throw homeroom.error;
  return [...new Set([...(assigned.data ?? []).map((r) => r.class_id), ...(homeroom.data ?? []).map((r) => r.id)])];
}

/** A teacher's own active classes (not the wider grade a grade head can also read). */
export async function listMyClasses(): Promise<ClassRow[]> {
  const ids = new Set(await taughtClassIds());
  return (await listClasses()).filter((c) => ids.has(c.id));
}

export async function getClassWithStudents(
  id: string,
): Promise<(ClassRecord & { teacherIds: string[]; students: StudentSummary[] }) | null> {
  if (!isUuid(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("classes")
    .select("*, class_teachers(teacher_id), students(id, first_name, last_name, admission_number, class_id, status)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { class_teachers, students, ...c } = data;
  return {
    ...c,
    teacherIds: (class_teachers ?? []).map((t) => t.teacher_id),
    students: (students ?? [])
      .filter((s) => s.status === "active")
      .map(toSummary)
      .sort((a, b) => a.lastName.localeCompare(b.lastName)),
  };
}

/** The teacher is the class's homeroom teacher or assigned to it. */
export function isTaughtBy(cls: { homeroom_teacher_id: string | null; teacherIds: string[] }, teacherId: string): boolean {
  return cls.homeroom_teacher_id === teacherId || cls.teacherIds.includes(teacherId);
}

/** The signed-in teacher teaches this learner (grade heads can see learners they don't teach). */
export async function teachesStudent(studentId: string): Promise<boolean> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("teaches_student", { p_student: studentId });
  if (error) throw error;
  return !!data;
}

export async function listTeachers(): Promise<TeacherOption[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "teacher")
    .eq("status", "active")
    .order("full_name");
  if (error) throw error;
  return (data ?? []).map((t) => ({ id: t.id, fullName: t.full_name }));
}

/** Active students of the caller's school that are not in the given class. */
export async function listStudentsNotInClass(classId: string): Promise<StudentSummary[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("id, first_name, last_name, admission_number, class_id")
    .eq("status", "active")
    .order("last_name")
    .limit(1000);
  if (error) throw error;
  return (data ?? []).filter((s) => s.class_id !== classId).map(toSummary);
}

/** Active students in the signed-in teacher's own classes, by last name, with their class's grade. */
export async function listMyStudents(): Promise<(StudentSummary & { grade: number | null })[]> {
  const classIds = await taughtClassIds();
  if (classIds.length === 0) return [];
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("id, first_name, last_name, admission_number, class_id, classes(grade)")
    .eq("status", "active")
    .in("class_id", classIds)
    .order("last_name")
    .order("first_name");
  if (error) throw error;
  return (data ?? []).map((s) => ({ ...toSummary(s), grade: s.classes?.grade ?? null }));
}

/** Active classes of the admin's school without a homeroom teacher (e.g. new classes after a rollover). */
export async function countClassesWithoutHomeroom(): Promise<number> {
  const supabase = await createServerSupabase();
  const { count, error } = await supabase
    .from("classes")
    .select("id", { count: "exact", head: true })
    .is("archived_at", null)
    .is("homeroom_teacher_id", null);
  if (error) throw error;
  return count ?? 0;
}

export async function getVisibleStudent(id: string) {
  if (!isUuid(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("id, first_name, last_name, admission_number, classes(name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { data: dob } = await supabase.rpc("student_date_of_birth", { p_student: id });
  return { ...data, date_of_birth: dob ?? null };
}
