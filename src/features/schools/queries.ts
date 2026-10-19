import "server-only";
import { isUuid } from "@/lib/ids";
import type { Tables } from "@/lib/database.types";
import { createServerSupabase } from "@/lib/supabase/server";

export type School = Tables<"schools">;
export type SchoolRow = School & { adminCount: number };

export async function listSchools(): Promise<SchoolRow[]> {
  const supabase = await createServerSupabase();
  const [{ data: schools, error }, { data: admins, error: adminsError }] = await Promise.all([
    supabase.from("schools").select("*").order("name"),
    supabase.from("profiles").select("school_id").eq("role", "admin"),
  ]);
  if (error) throw error;
  if (adminsError) throw adminsError;
  const counts = new Map<string, number>();
  for (const a of admins ?? []) if (a.school_id) counts.set(a.school_id, (counts.get(a.school_id) ?? 0) + 1);
  return (schools ?? []).map((s) => ({ ...s, adminCount: counts.get(s.id) ?? 0 }));
}

export async function getSchool(id: string): Promise<School | null> {
  if (!isUuid(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("schools").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}
