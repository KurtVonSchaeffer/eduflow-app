"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { sendContactAlerts } from "@/features/messages/send-contact-alerts";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { assessmentSchema, commentRowsSchema, learnerFields, markRowsSchema, termSchema } from "./schemas";

function refresh() {
  revalidatePath("/teacher/classes", "layout");
  revalidatePath("/admin/reports", "layout");
  revalidatePath("/parent/children", "layout");
}

/** Adds an assessment to a class (RLS: only its teachers) and opens its mark sheet. */
export async function addAssessment(classId: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(classId) || !caller.school_id) return fail("That class could not be found.");
  const parsed = assessmentSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const a = parsed.data;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("assessments")
    .insert({ school_id: caller.school_id, class_id: classId, term: a.term, subject: a.subject, title: a.title, out_of: a.outOf, date: a.date, created_by: caller.id })
    .select("id")
    .single();
  if (error) return fromDbError(error);
  refresh();
  redirect(`/teacher/classes/${classId}/marks/${data.id}`);
}

/** Saves the class's marks for one assessment (save_marks checks the teacher, the learners and the total). */
export async function saveMarks(assessmentId: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(assessmentId)) return fail("That assessment could not be found.");
  const parsed = markRowsSchema.safeParse(learnerFields(form, "mark-").map((f) => ({ studentId: f.studentId, mark: f.value })));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("save_marks", {
    p_assessment: assessmentId,
    p_shared: form.get("shared") === "on",
    p_rows: parsed.data.map((r) => ({ student_id: r.studentId, mark: r.mark })),
  });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}

export async function removeAssessment(classId: string, id: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id) || !isUuid(classId)) return fail("That assessment could not be found.");
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("assessments").delete().eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (data.length === 0) return fail("That assessment could not be found.");
  refresh();
  redirect(`/teacher/classes/${classId}/marks`);
}

export async function saveComments(classId: string, term: number, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(classId) || !termSchema.safeParse(term).success) return fail("That class could not be found.");
  const parsed = commentRowsSchema.safeParse(learnerFields(form, "comment-").map((f) => ({ studentId: f.studentId, comment: f.value })));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("save_report_comments", {
    p_class: classId,
    p_term: term,
    p_rows: parsed.data.map((r) => ({ student_id: r.studentId, comment: r.comment })),
  });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}

/** Gives parents a class's reports as they are now, and tells them. */
export async function releaseReports(classId: string, term: number): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(classId) || !termSchema.safeParse(term).success) return fail("That class could not be found.");
  const supabase = await createServerSupabase();
  const { data: release, error } = await supabase.rpc("release_reports", { p_class: classId, p_term: term });
  if (error) return fromDbError(error);
  after(() => sendContactAlerts("report", release));
  refresh();
  return ok(null);
}

/** Takes a class's reports for a term back from parents. */
export async function takeBackReports(classId: string, term: number): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(classId) || !termSchema.safeParse(term).success) return fail("That class could not be found.");
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("report_cards").delete().eq("class_id", classId).eq("term", term);
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}
