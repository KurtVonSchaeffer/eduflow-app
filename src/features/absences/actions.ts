"use server";

import { sastToday } from "@/features/attendance/logic";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { absenceSchema } from "./schemas";

function refresh() {
  revalidatePath("/parent", "layout");
  revalidatePath("/teacher/classes", "layout");
  revalidatePath("/admin/attendance", "layout");
}

/** A parent says their child will be away (RLS: only their own active child). */
export async function reportAbsence(studentId: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("parent");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(studentId) || !caller.school_id) return fail("That child could not be found.");
  const parsed = absenceSchema(sastToday(new Date())).safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { error } = await supabase.from("absence_reports").insert({
    school_id: caller.school_id,
    student_id: studentId,
    from_date: parsed.data.fromDate,
    to_date: parsed.data.toDate,
    reason: parsed.data.reason,
    reported_by: caller.id,
  });
  if (error?.code === "23505") return fail("An absence starting on that day was already reported.");
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}

/** Takes back a report (RLS: only the parent who made it, until it is over). */
export async function cancelAbsence(id: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("parent");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id)) return fail("That absence could not be found.");
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("absence_reports").delete().eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (data.length === 0) return fail("That absence could not be found.");
  refresh();
  return ok(null);
}
