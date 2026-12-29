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
  /** What payments leave open of the fees due before today. */
  overdueCents: number;
  /** The family agreed something with the school, so they get no reminders. */
  arrangement: boolean;
};
export type FeeBatch = { id: string; description: string; chargedTo: string; amountCents: number; date: string; dueDate: string | null; learners: number };
export type FeeEntry = { id: string; description: string; amountCents: number; date: string; dueDate: string | null };
export type FeeDue = { studentId: string; firstName: string; overdueCents: number; next: { date: string; cents: number } | null };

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
        overdueCents: b.overdue_cents,
        arrangement: b.arrangement,
      })),
    );
    if ((data ?? []).length < PAGE) return rows;
  }
}

/** Admins: the latest 50 fees charged to a group. */
export async function listFeeBatches(): Promise<FeeBatch[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("fee_batches")
    .select("id, description, charged_to, amount_cents, entry_date, due_date, learners")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw error;
  return (data ?? []).map((b) => ({
    id: b.id,
    description: b.description,
    chargedTo: b.charged_to,
    amountCents: b.amount_cents,
    date: b.entry_date,
    dueDate: b.due_date,
    learners: b.learners,
  }));
}

/** Admins: when parents were last reminded about overdue fees. */
export async function getLastFeeReminder(): Promise<string | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("fee_reminders").select("created_at").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (error) throw error;
  return data?.created_at ?? null;
}

/** Admins: whether the learner's family has a payment arrangement. */
export async function hasFeeArrangement(studentId: string): Promise<boolean> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("fee_arrangements").select("id").eq("student_id", studentId).maybeSingle();
  if (error) throw error;
  return data !== null;
}

/** Parents: what is overdue or due soon for each of their children. */
export async function listFeesDue(): Promise<FeeDue[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("parent_fees_due");
  if (error) throw error;
  return (data ?? []).map((d) => ({
    studentId: d.student_id,
    firstName: d.first_name,
    overdueCents: d.overdue_cents,
    next: d.next_due !== null && d.next_cents !== null ? { date: d.next_due, cents: d.next_cents } : null,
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
      .select("id, description, amount_cents, entry_date, due_date")
      .eq("student_id", studentId)
      .order("entry_date", { ascending: false })
      .order("due_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []).map((e) => ({ id: e.id, description: e.description, amountCents: e.amount_cents, date: e.entry_date, dueDate: e.due_date })));
    if ((data ?? []).length < PAGE) return rows;
  }
}
