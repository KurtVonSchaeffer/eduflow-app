"use server";

import { sastToday } from "@/features/attendance/logic";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { detentionSchema, outcomeSchema } from "./schemas";

function refresh() {
  revalidatePath("/teacher/students", "layout");
  revalidatePath("/admin/students", "layout");
}

/** Gives a learner detention (RLS: their teachers, grade head and school admins). */
export async function giveDetention(studentId: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher", "admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(studentId) || !caller.school_id) return fail("That learner could not be found.");
  const parsed = detentionSchema(sastToday(new Date())).safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("detentions").insert({
    school_id: caller.school_id,
    student_id: studentId,
    held_on: parsed.data.heldOn,
    reason: parsed.data.reason,
    created_by: caller.id,
  });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}

/** Records whether the learner came (the database lets only an admin change it afterwards). */
export async function recordDetention(id: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher", "admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id)) return fail("That detention could not be found.");
  const parsed = outcomeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("record_detention", {
    p_id: id,
    p_outcome: parsed.data.outcome,
    p_supervisor: parsed.data.supervisor,
    p_note: parsed.data.note,
  });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}
