"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { sastToday } from "@/features/attendance/logic";
import { sendContactAlerts } from "@/features/messages/send-contact-alerts";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { slipSchema } from "./schemas";

const NOT_FOUND = "That permission slip could not be found.";

function refresh() {
  revalidatePath("/admin/slips", "layout");
  revalidatePath("/teacher/classes", "layout");
  revalidatePath("/parent", "layout");
}

/** Asks parents for permission. RLS: admins ask anyone in their school, teachers only a class they teach. */
export async function addSlip(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin", "teacher");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail("Your account has no school.");
  const parsed = slipSchema(sastToday(new Date())).safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const s = parsed.data;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("permission_slips").insert({
    school_id: caller.school_id,
    title: s.title,
    details: s.details,
    on_date: s.onDate,
    answer_by: s.answerBy,
    audience: s.audience,
    grade: s.grade,
    class_id: s.classId,
    created_by: caller.id,
  }).select("id").single();
  if (error) return fromDbError(error);
  after(() => sendContactAlerts("slip", data.id));
  refresh();
  return ok(null);
}

/** Removes a slip with its answers and goes back to the list. RLS: admins any, teachers those for their class. */
export async function removeSlip(id: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin", "teacher");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id)) return fail(NOT_FOUND);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("permission_slips").delete().eq("id", id).select("class_id");
  if (error) return fromDbError(error);
  if (data.length === 0) return fail(NOT_FOUND);
  refresh();
  redirect(caller.role === "admin" ? "/admin/slips" : `/teacher/classes/${data[0].class_id}/slips`);
}

/** Emails the parents who have not answered; returns how many (remind_slip checks who may, and once a day). */
export async function remindSlip(id: string): Promise<ActionResult<number>> {
  const caller = await requireActionRole("admin", "teacher");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id)) return fail(NOT_FOUND);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("remind_slip", { p_slip: id });
  if (error) return fromDbError(error);
  after(() => sendContactAlerts("slipReminder", id));
  refresh();
  return ok(data);
}

/** A parent's yes or no for one child (answer_slip checks the child, the slip and the last day). */
export async function answerSlip(slipId: string, studentId: string, allowed: boolean): Promise<ActionResult<null>> {
  const caller = await requireActionRole("parent");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(slipId) || !isUuid(studentId) || typeof allowed !== "boolean") return fail(NOT_FOUND);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("answer_slip", { p_slip: slipId, p_student: studentId, p_allowed: allowed });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}
