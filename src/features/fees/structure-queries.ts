import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";

export type FeeItem = {
  id: string;
  description: string;
  /** null: the whole school. */
  grade: number | null;
  amountCents: number;
  inParts: boolean;
  /** Learners it has been charged to, and who would be charged now, and how much each. */
  charged: number;
  toCharge: number;
  eachCents: number;
};
export type FeeStructure = { id: string; dueDates: string[]; items: FeeItem[] };

/** Admins: their school's fees for a year (RLS), with who each fee has been and would be charged to. */
export async function getFeeStructure(year: number): Promise<FeeStructure | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("fee_structures")
    .select("id, due_dates, fee_structure_items(id, description, grade, amount_cents, in_parts, created_at)")
    .eq("year", year)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { data: summary, error: summaryError } = await supabase.rpc("fee_structure_summary", { p_structure: data.id });
  if (summaryError) throw summaryError;
  const counts = new Map((summary ?? []).map((s) => [s.item_id, s]));
  const items = [...data.fee_structure_items]
    .sort((a, b) => a.created_at.localeCompare(b.created_at) || (a.grade ?? -1) - (b.grade ?? -1))
    .map((i) => ({
      id: i.id,
      description: i.description,
      grade: i.grade,
      amountCents: i.amount_cents,
      inParts: i.in_parts,
      charged: counts.get(i.id)?.charged ?? 0,
      toCharge: counts.get(i.id)?.to_charge ?? 0,
      eachCents: counts.get(i.id)?.each_cents ?? 0,
    }));
  return { id: data.id, dueDates: data.due_dates, items };
}

/** Admins: active learners whose class has no grade, or who have no class. Fees for a grade miss them. */
export async function countLearnersWithoutGrade(): Promise<number> {
  const supabase = await createServerSupabase();
  const active = () => supabase.from("students").select("id, classes!inner(grade)", { count: "exact", head: true }).eq("status", "active");
  const [all, graded] = await Promise.all([
    supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active"),
    active().not("classes.grade", "is", null),
  ]);
  if (all.error) throw all.error;
  if (graded.error) throw graded.error;
  return (all.count ?? 0) - (graded.count ?? 0);
}
