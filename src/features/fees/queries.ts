import "server-only";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

export type FeeBalance = {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string | null;
  withdrawn: boolean;
  balanceCents: number;
};
export type FeeBatch = { id: string; description: string; chargedTo: string; amountCents: number; date: string; learners: number };
export type FeeEntry = { id: string; description: string; amountCents: number; date: string };

const PAGE = 1000; // PostgREST returns at most this many rows at once

/** Admins: every learner whose account is not settled, most owed first. */
export async function listFeeBalances(): Promise<FeeBalance[]> {
  const supabase = await createServerSupabase();
  const rows: FeeBalance[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.rpc("fee_balances").range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(
      ...(data ?? []).map((b) => ({
        studentId: b.student_id,
        studentName: b.student_name,
        admissionNumber: b.admission_number,
        className: b.class_name ?? null,
        withdrawn: b.withdrawn,
        balanceCents: b.balance_cents,
      })),
    );
    if ((data ?? []).length < PAGE) return rows;
  }
}

/** Admins: the latest 20 fees charged to a group. */
export async function listFeeBatches(): Promise<FeeBatch[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("fee_batches")
    .select("id, description, charged_to, amount_cents, entry_date, learners")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw error;
  return (data ?? []).map((b) => ({
    id: b.id,
    description: b.description,
    chargedTo: b.charged_to,
    amountCents: b.amount_cents,
    date: b.entry_date,
    learners: b.learners,
  }));
}

/** One learner's whole account (the balance is its sum), newest first (RLS: the school's admins and the learner's parents). */
export async function listFeeEntries(studentId: string): Promise<FeeEntry[]> {
  if (!isUuid(studentId)) return [];
  const supabase = await createServerSupabase();
  const rows: FeeEntry[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("fee_entries")
      .select("id, description, amount_cents, entry_date")
      .eq("student_id", studentId)
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []).map((e) => ({ id: e.id, description: e.description, amountCents: e.amount_cents, date: e.entry_date })));
    if ((data ?? []).length < PAGE) return rows;
  }
}
