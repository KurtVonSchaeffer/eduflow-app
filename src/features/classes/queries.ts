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

/** Classes visible to the caller (admins: whole school; teachers: their own, via RLS). */
export async function listClasses(): Promise<ClassRow[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("classes")
    .select("*, class_teachers(profiles(full_name)), students(count)")
    .order("academic_year", { ascending: false })
    .order("name");
  if (error) throw error;
  return (data ?? []).map(({ class_teachers, students, ...c }) => ({
    ...c,
    teacherNames: (class_teachers ?? []).map((t) => t.profiles?.full_name).filter((n): n is string => !!n),
    studentCount: students?.[0]?.count ?? 0,
  }));
}

/** A teacher's classes — same query; RLS limits rows to classes they teach. */
export const listMyClasses = listClasses;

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

/** Active students the signed-in teacher can see (RLS: teaches_student), by last name. */
export async function listMyStudents(): Promise<StudentSummary[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("id, first_name, last_name, admission_number, class_id")
    .eq("status", "active")
    .order("last_name")
    .order("first_name");
  if (error) throw error;
  return (data ?? []).map(toSummary);
}

export async function getVisibleStudent(id: string) {
  if (!isUuid(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("id, first_name, last_name, admission_number, date_of_birth, classes(name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data;
}
