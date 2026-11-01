import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import type { RolloverClass } from "./logic";

/** Active (not archived) classes of the admin's school with their active learner counts (RLS: the admin's school). */
export async function listActiveClassesForRollover(): Promise<RolloverClass[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("classes")
    .select("id, name, grade, academic_year, students(count)")
    .is("archived_at", null)
    .eq("students.status", "active")
    .order("grade", { ascending: true, nullsFirst: false })
    .order("name");
  if (error) throw error;
  return (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    grade: c.grade,
    academicYear: c.academic_year,
    learnerCount: c.students?.[0]?.count ?? 0,
  }));
}
