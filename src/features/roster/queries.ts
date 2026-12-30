import "server-only";
import { isUuid } from "@/lib/ids";
import type { Tables } from "@/lib/database.types";
import { createServerSupabase } from "@/lib/supabase/server";
import { escapeIlike } from "./search";

export type Student = Tables<"students">;
export type StudentRow = Student & { className: string | null; guardianCount: number };
export type ClassOption = { id: string; name: string; academicYear: string | null };

/** Students of the caller's school (RLS), newest filters first. `q` matches name or admission number. */
export async function listStudents(params: {
  q?: string;
  classId?: string;
  status?: "active" | "withdrawn";
}): Promise<StudentRow[]> {
  const supabase = await createServerSupabase();
  let query = supabase
    .from("students")
    .select("id, school_id, first_name, last_name, admission_number, class_id, status, created_at, search_text, classes(name), guardianships(count)")
    .eq("status", params.status ?? "active")
    .order("last_name")
    .order("first_name")
    .limit(200);
  const q = params.q?.trim().toLowerCase();
  if (q) query = query.ilike("search_text", `%${escapeIlike(q)}%`);
  if (params.classId) query = query.eq("class_id", params.classId);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(({ classes, guardianships, ...s }) => ({
    ...s,
    date_of_birth: null,
    className: classes?.name ?? null,
    guardianCount: guardianships?.[0]?.count ?? 0,
  }));
}

export async function getStudent(id: string): Promise<(Student & { className: string | null }) | null> {
  if (!isUuid(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("id, school_id, first_name, last_name, admission_number, class_id, status, created_at, search_text, classes(name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { classes, ...s } = data;
  const { data: dob } = await supabase.rpc("student_date_of_birth", { p_student: id });
  return { ...s, date_of_birth: dob ?? null, className: classes?.name ?? null };
}

/**
 * Active classes for the class picker. `currentClassId` (the learner's own class) is included even
 * when archived, so editing a learner who left doesn't silently clear their class.
 */
export async function listClassOptions(currentClassId?: string | null): Promise<ClassOption[]> {
  const supabase = await createServerSupabase();
  const base = supabase.from("classes").select("id, name, academic_year");
  const { data, error } = await (currentClassId && isUuid(currentClassId)
    ? base.or(`archived_at.is.null,id.eq.${currentClassId}`)
    : base.is("archived_at", null)
  ).order("name");
  if (error) throw error;
  return (data ?? []).map((c) => ({ id: c.id, name: c.name, academicYear: c.academic_year }));
}

/** Last 4 characters and age of the student's active link code, if any (admin-only DB function). */
export async function getLinkCodeStatus(studentId: string): Promise<{ last4: string; createdAt: string } | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("link_code_status", { p_student: studentId });
  if (error) throw error;
  const row = data?.[0];
  return row ? { last4: row.last4, createdAt: row.created_at } : null;
}
