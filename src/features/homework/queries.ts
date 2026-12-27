import "server-only";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

export type Homework = { id: string; title: string; details: string; dueDate: string };

/** A class's homework due on or after `from`, soonest first (RLS: its teachers, and parents of its learners). */
export async function listHomework(classId: string | null, from: string): Promise<Homework[]> {
  if (!classId || !isUuid(classId)) return [];
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("homework")
    .select("id, title, details, due_date")
    .eq("class_id", classId)
    .gte("due_date", from)
    .order("due_date")
    .order("created_at")
    .limit(100);
  if (error) throw error;
  return (data ?? []).map((h) => ({ id: h.id, title: h.title, details: h.details, dueDate: h.due_date }));
}
