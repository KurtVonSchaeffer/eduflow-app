import "server-only";
import { escapeIlike } from "@/features/roster/search";
import { createServerSupabase } from "@/lib/supabase/server";
import type { PlanFilters } from "./rules";

export type Plan = {
  id: string;
  title: string;
  subject: string;
  grade: number;
  year: number;
  term: number | null;
  shared: boolean;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  ownerId: string | null;
  ownerName: string | null;
};

export const PLANS_SHOWN = 100;

/** The caller's own plans and those shared in their school (RLS), newest first. `total` counts all that match. */
export async function listPlans(filters: PlanFilters, myId: string): Promise<{ plans: Plan[]; total: number }> {
  const supabase = await createServerSupabase();
  let query = supabase
    .from("learning_plans")
    .select("id, title, subject, grade, year, term, shared, file_name, mime_type, size_bytes, owner_id, profiles(full_name)", { count: "exact" });
  if (filters.q) query = query.ilike("search_text", `%${escapeIlike(filters.q)}%`);
  if (filters.grade !== null) query = query.eq("grade", filters.grade);
  if (filters.term !== null) query = query.eq("term", filters.term);
  if (filters.year !== null) query = query.eq("year", filters.year);
  if (filters.mine) query = query.eq("owner_id", myId);
  const { data, error, count } = await query.order("created_at", { ascending: false }).order("id").limit(PLANS_SHOWN);
  if (error) throw error;
  const plans = (data ?? []).map((p) => ({
    id: p.id,
    title: p.title,
    subject: p.subject,
    grade: p.grade,
    year: p.year,
    term: p.term,
    shared: p.shared,
    fileName: p.file_name,
    mimeType: p.mime_type,
    sizeBytes: p.size_bytes,
    ownerId: p.owner_id,
    ownerName: p.profiles?.full_name ?? null,
  }));
  return { plans, total: count ?? plans.length };
}
