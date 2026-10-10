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
