import "server-only";
import { audienceLabel } from "@/features/announcements/audience";
import { PAGE } from "@/lib/all-rows";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

export type Slip = { id: string; title: string; details: string; onDate: string; answerBy: string; audience: "school" | "grade" | "class"; forWhom: string; remindedAt: string | null };

const COLUMNS = "id, title, details, on_date, answer_by, audience, grade, reminded_at, classes(name)";
const LISTED = 100;

type Row = { id: string; title: string; details: string; on_date: string; answer_by: string; audience: Slip["audience"]; grade: number | null; reminded_at: string | null; classes: { name: string } | null };

const toSlip = (r: Row): Slip => ({
  id: r.id,
  title: r.title,
  details: r.details,
  onDate: r.on_date,
  answerBy: r.answer_by,
  audience: r.audience,
  forWhom: audienceLabel({ audience: r.audience, grade: r.grade, className: r.classes?.name ?? null }),
  remindedAt: r.reminded_at,
});

type ClassRef = { id: string; grade: number | null };

/** PostgREST filter for the slips that concern a class. */
const concerning = (cls: ClassRef) => ["audience.eq.school", `class_id.eq.${cls.id}`, ...(cls.grade === null ? [] : [`grade.eq.${cls.grade}`])].join(",");

/**
 * Slips with how many learners still need an answer (null once the day is over), latest first.
 * For a teacher, pass the class: only slips that concern it, and only its learners are counted.
 */
export async function listSlips(cls?: ClassRef): Promise<(Slip & { waiting: number | null })[]> {
  const supabase = await createServerSupabase();
  const base = supabase.from("permission_slips").select(COLUMNS);
  const [slips, waiting] = await Promise.all([
    (cls ? base.or(concerning(cls)) : base).order("on_date", { ascending: false }).order("created_at", { ascending: false }).limit(LISTED),
    supabase.rpc("slip_waiting", cls ? { p_class: cls.id } : {}),
  ]);
  if (slips.error) throw slips.error;
  if (waiting.error) throw waiting.error;
  const waitingFor = new Map(waiting.data.map((w) => [w.slip_id, w.waiting]));
  return slips.data.map((r) => ({ ...toSlip(r), waiting: waitingFor.get(r.id) ?? null }));
}

export type SlipLearner = { id: string; name: string; className: string | null; allowed: boolean | null; parentName: string | null; answeredAt: string | null; hasParent: boolean };

/** One slip with every learner's answer: the whole school's for admins, one class's for its teachers (null when it does not concern that class). */
export async function getSlip(id: string, cls?: ClassRef): Promise<{ slip: Slip; learners: SlipLearner[] } | null> {
  if (!isUuid(id)) return null;
  const supabase = await createServerSupabase();
  const base = supabase.from("permission_slips").select(COLUMNS).eq("id", id);
  const { data, error } = await (cls ? base.or(concerning(cls)) : base).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const learners: SlipLearner[] = [];
  for (let from = 0; ; from += PAGE) {
    const page = await supabase.rpc("slip_roster", cls ? { p_slip: id, p_class: cls.id } : { p_slip: id }).range(from, from + PAGE - 1);
    if (page.error) throw page.error;
    learners.push(
      ...page.data.map((r) => ({
        id: r.student_id,
        name: `${r.last_name}, ${r.first_name}`,
        className: r.class_name,
        allowed: r.allowed,
        parentName: r.parent_name,
        answeredAt: r.answered_at,
        hasParent: r.has_parent,
      })),
    );
    if (page.data.length < PAGE) return { slip: toSlip(data), learners };
  }
}

export type ParentSlip = { slipId: string; title: string; details: string; onDate: string; answerBy: string; studentId: string; firstName: string; allowed: boolean | null; answeredByYou: boolean };

/** The signed-in parent's slips that are not over, one per child, soonest last day to answer first. */
export async function listParentSlips(): Promise<ParentSlip[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("parent_slips");
  if (error) throw error;
  return data.map((r) => ({
    slipId: r.slip_id,
    title: r.title,
    details: r.details,
    onDate: r.on_date,
    answerBy: r.answer_by,
    studentId: r.student_id,
    firstName: r.first_name,
    allowed: r.allowed,
    answeredByYou: r.answered_by_you,
  }));
}
