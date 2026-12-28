import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";

export type Fundraiser = { id: string; name: string; goalCents: number; lastDay: string; howToPay: string; totalCents: number };

/** The school's fundraisers with the school total, latest last day first (RLS). `endingFrom` leaves out those that ended before it. */
export async function listFundraisers({ endingFrom }: { endingFrom?: string } = {}): Promise<Fundraiser[]> {
  const supabase = await createServerSupabase();
  const base = supabase.from("fundraisers").select("id, name, goal_cents, last_day, how_to_pay");
  const [rows, totals] = await Promise.all([
    (endingFrom ? base.gte("last_day", endingFrom) : base).order("last_day", { ascending: false }).order("created_at", { ascending: false }),
    supabase.rpc("fundraiser_totals"),
  ]);
  if (rows.error) throw rows.error;
  if (totals.error) throw totals.error;
  const totalOf = new Map(totals.data.map((t) => [t.fundraiser_id, t.total_cents]));
  return rows.data.map((f) => ({
    id: f.id,
    name: f.name,
    goalCents: f.goal_cents,
    lastDay: f.last_day,
    howToPay: f.how_to_pay,
    totalCents: totalOf.get(f.id) ?? 0,
  }));
}

/** For pages about something else: a failed read is logged and shows no fundraisers instead of breaking the page. */
export async function listFundraisersOrNone(options?: { endingFrom?: string }): Promise<Fundraiser[]> {
  try {
    return await listFundraisers(options);
  } catch (error) {
    console.error("list fundraisers failed", error);
    return [];
  }
}

export type ClassTotal = { classId: string; className: string; totalCents: number };

/** One fundraiser with its class totals: every class for admins, only their own for teachers. */
export async function getFundraiser(id: string): Promise<{ fundraiser: Fundraiser; classes: ClassTotal[] } | null> {
  const fundraiser = (await listFundraisers()).find((f) => f.id === id);
  if (!fundraiser) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("fundraiser_class_totals", { p_fundraiser: fundraiser.id });
  if (error) throw error;
  return { fundraiser, classes: data.map((c) => ({ classId: c.class_id, className: c.class_name, totalCents: c.total_cents })) };
}

/** What each learner brought to this class, in cents by learner id (RLS: the class's teachers and the school's admins). */
export async function listAmounts(fundraiserId: string, classId: string): Promise<Map<string, number>> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("fundraiser_amounts").select("student_id, amount_cents").eq("fundraiser_id", fundraiserId).eq("class_id", classId);
  if (error) throw error;
  return new Map(data.map((a) => [a.student_id, a.amount_cents]));
}
