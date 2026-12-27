import "server-only";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import type { SubjectResult, Term } from "./logic";

export type Assessment = { id: string; classId: string; term: number; subject: string; title: string; outOf: number; date: string; shared: boolean };

const COLUMNS = "id, class_id, term, subject, title, out_of, date, shared";
type Row = { id: string; class_id: string; term: number; subject: string; title: string; out_of: number; date: string; shared: boolean };
const toAssessment = (a: Row): Assessment => ({
  id: a.id,
  classId: a.class_id,
  term: a.term,
  subject: a.subject,
  title: a.title,
  outOf: a.out_of,
  date: a.date,
  shared: a.shared,
});

/** A class's assessments for a term, newest first (RLS: its teachers and the school's admins). */
export async function listAssessments(classId: string, term: Term): Promise<Assessment[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("assessments").select(COLUMNS).eq("class_id", classId).eq("term", term).order("date", { ascending: false }).order("created_at", { ascending: false });
  if (error) throw error;
  return data.map(toAssessment);
}

/** One assessment of this class with its marks by learner id. */
export async function getAssessment(classId: string, id: string): Promise<{ assessment: Assessment; marks: Map<string, number> } | null> {
  if (!isUuid(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("assessments").select(`${COLUMNS}, marks(student_id, mark)`).eq("id", id).eq("class_id", classId).maybeSingle();
  if (error) throw error;
  return data ? { assessment: toAssessment(data), marks: new Map(data.marks.map((m) => [m.student_id, m.mark])) } : null;
}

export type SharedMark = { id: string; subject: string; title: string; date: string; mark: number; outOf: number };

const RECENT_MARKS = 20;

/** A child's latest shared marks, newest first (RLS: their own parents). */
export async function listSharedMarks(studentId: string): Promise<SharedMark[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("assessments")
    .select("id, subject, title, date, out_of, marks!inner(mark)")
    .eq("marks.student_id", studentId)
    .order("date", { ascending: false })
    .limit(RECENT_MARKS);
  if (error) throw error;
  return data.map((a) => ({ id: a.id, subject: a.subject, title: a.title, date: a.date, mark: a.marks[0].mark, outOf: a.out_of }));
}

export type ReportPreview = { subjects: SubjectResult[]; comment: string };

/** What each learner's report says right now, by learner id (the class's teachers and the school's admins). */
export async function getReportPreview(classId: string, term: Term): Promise<Map<string, ReportPreview>> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("report_preview", { p_class: classId, p_term: term });
  if (error) throw error;
  return new Map(data.map((r) => [r.student_id, { subjects: r.subjects as SubjectResult[], comment: r.comment }]));
}

/** Which of these classes have released reports for a term (RLS: the admin's school). */
export async function listReleasedClassIds(classIds: readonly string[], term: Term): Promise<Set<string>> {
  const supabase = await createServerSupabase();
  // One row per class is enough, so this stays small however many learners there are.
  const { data, error } = await supabase
    .from("classes")
    .select("id, report_cards!inner(id)")
    .in("id", [...classIds])
    .eq("report_cards.term", term)
    .limit(1, { referencedTable: "report_cards" });
  if (error) throw error;
  return new Set(data.map((c) => c.id));
}

/** When this class's reports were last released, or null. */
export async function getReleasedAt(classId: string, term: Term): Promise<string | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("report_cards")
    .select("released_at")
    .eq("class_id", classId)
    .eq("term", term)
    .order("released_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.released_at ?? null;
}

export type ReportCard = {
  id: string;
  term: number;
  className: string;
  academicYear: string;
  subjects: SubjectResult[];
  comment: string;
  releasedAt: string;
};

/** A child's released reports, newest first (RLS: their own parents). */
export async function listReportCards(studentId: string): Promise<ReportCard[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("report_cards")
    .select("id, term, class_name, academic_year, subjects, comment, released_at")
    .eq("student_id", studentId)
    .order("academic_year", { ascending: false })
    .order("term", { ascending: false });
  if (error) throw error;
  return data.map((r) => ({
    id: r.id,
    term: r.term,
    className: r.class_name,
    academicYear: r.academic_year,
    subjects: r.subjects as SubjectResult[],
    comment: r.comment,
    releasedAt: r.released_at,
  }));
}
