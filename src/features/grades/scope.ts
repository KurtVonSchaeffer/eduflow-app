import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import type { Role } from "@/lib/roles";

export type UserScope = {
  role: Role;
  schoolId: string | null;
  academicYearId: string | null;
  schoolWide: boolean;
  classIds: string[];
  gradeIds: string[];
  grades: number[];
  subjectIds: string[];
};

type ScopePayload = {
  role: Role;
  school_id: string | null;
  academic_year_id: string | null;
  school_wide: boolean;
  class_ids: string[] | null;
  grade_ids: string[] | null;
  grades: number[] | null;
  subject_ids: string[] | null;
};

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}

function asNumberArray(value: unknown): number[] {
  return Array.isArray(value) ? value.filter((v): v is number => typeof v === "number") : [];
}

/** Pure mapping from the `user_scope` RPC payload. */
export function parseUserScope(payload: unknown): UserScope | null {
  if (!payload || typeof payload !== "object") return null;
  const p = payload as ScopePayload;
  if (!p.role) return null;
  return {
    role: p.role,
    schoolId: p.school_id ?? null,
    academicYearId: p.academic_year_id ?? null,
    schoolWide: !!p.school_wide,
    classIds: asStringArray(p.class_ids),
    gradeIds: asStringArray(p.grade_ids),
    grades: asNumberArray(p.grades),
    subjectIds: asStringArray(p.subject_ids),
  };
}

/** Classes, grades and subjects the signed-in user can see (current academic year). */
export async function getUserScope(): Promise<UserScope | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("user_scope");
  if (error) throw error;
  return parseUserScope(data);
}
