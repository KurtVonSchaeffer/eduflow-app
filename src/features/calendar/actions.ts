"use server";

import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { eventSchema } from "./schemas";

function refresh() {
  revalidatePath("/admin/calendar");
  revalidatePath("/teacher", "layout");
  revalidatePath("/parent", "layout");
}

/** Adds an event to the admin's own school calendar. */
export async function addEvent(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail("Your account has no school.");
  const parsed = eventSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const e = parsed.data;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("school_events").insert({
    school_id: caller.school_id,
    title: e.title,
    details: e.details,
    starts_on: e.startsOn,
    ends_on: e.endsOn,
    start_time: e.startTime,
    audience: e.audience,
    grade: e.grade,
    class_id: e.classId,
    created_by: caller.id,
  });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}

export async function removeEvent(id: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id)) return fail("That event could not be found.");
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("school_events").delete().eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (data.length === 0) return fail("That event could not be found.");
  refresh();
  return ok(null);
}
