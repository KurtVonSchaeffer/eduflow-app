import "server-only";
import type { Profile } from "@/lib/roles";
import { createServerSupabase } from "@/lib/supabase/server";

/** Teachers and admins of a school, as visible to the caller under RLS. */
export async function listStaff(schoolId: string): Promise<Profile[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("school_id", schoolId)
    .in("role", ["teacher", "admin"])
    .order("full_name");
  if (error) throw error;
  return data ?? [];
}
