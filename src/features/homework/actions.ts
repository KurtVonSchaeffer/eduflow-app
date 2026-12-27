"use server";

import { after } from "next/server";
import { sastToday } from "@/features/attendance/logic";
import { sendContactAlerts } from "@/features/messages/send-contact-alerts";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { homeworkSchema } from "./schemas";

const NO_PERMISSION = "You do not have permission to do that.";

function refresh(classId: string) {
  revalidatePath(`/teacher/classes/${classId}/homework`);
  revalidatePath("/parent", "layout");
}

/** Teachers of the class only (enforced by RLS). */
export async function setHomework(classId: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id || typeof classId !== "string" || !isUuid(classId)) return fail(NO_PERMISSION);
  const parsed = homeworkSchema(sastToday(new Date())).safeParse({
    title: form.get("title"),
    details: form.get("details"),
    dueDate: form.get("dueDate"),
  });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("homework").insert({
    school_id: caller.school_id,
    class_id: classId,
    title: parsed.data.title,
    details: parsed.data.details,
    due_date: parsed.data.dueDate,
    created_by: caller.id,
  }).select("id").single();
  if (error) return fromDbError(error);
  after(() => sendContactAlerts("homework", data.id));
  refresh(classId);
  return ok(null);
}

export async function removeHomework(id: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  if (typeof id !== "string" || !isUuid(id)) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("homework").delete().eq("id", id).select("class_id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh(data[0].class_id);
  return ok(null);
}
