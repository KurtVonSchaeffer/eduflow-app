import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";

export type LinkedChild = { id: string; firstName: string; lastName: string };

/** Children the signed-in parent guards (RLS limits rows to their own guardianships). */
export async function listLinkedChildren(): Promise<LinkedChild[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("id, first_name, last_name")
    .order("first_name");
  if (error) throw error;
  return (data ?? []).map((s) => ({ id: s.id, firstName: s.first_name, lastName: s.last_name }));
}

export type Guardian = { parentId: string; fullName: string; email: string; relationship: string | null };

/** Guardians linked to a student, as visible to the caller (admins: own school). */
export async function listGuardians(studentId: string): Promise<Guardian[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("guardianships")
    .select("parent_id, relationship, profiles(full_name, email)")
    .eq("student_id", studentId);
  if (error) throw error;
  return (data ?? []).map((g) => ({
    parentId: g.parent_id,
    relationship: g.relationship,
    fullName: g.profiles?.full_name ?? "Unknown",
    email: g.profiles?.email ?? "",
  }));
}
