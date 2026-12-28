"use server";

import { redirect } from "next/navigation";
import { sastToday } from "@/features/attendance/logic";
import { learnerFields } from "@/features/marks/schemas";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { amountRowsSchema, fundraiserSchema } from "./schemas";

const NOT_FOUND = "That fundraiser could not be found.";

function refresh() {
  revalidatePath("/admin/fundraisers", "layout");
  revalidatePath("/teacher/classes", "layout");
  revalidatePath("/parent/dashboard");
}

/** Adds a fundraiser to the admin's own school. */
export async function addFundraiser(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail("Your account has no school.");
  const parsed = fundraiserSchema(sastToday(new Date())).safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const f = parsed.data;
  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("fundraisers")
    .insert({ school_id: caller.school_id, name: f.name, goal_cents: f.goal, last_day: f.lastDay, how_to_pay: f.howToPay, created_by: caller.id });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}

/** Removes a fundraiser with every amount recorded for it, and goes back to the list. */
export async function removeFundraiser(id: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id)) return fail(NOT_FOUND);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("fundraisers").delete().eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (data.length === 0) return fail(NOT_FOUND);
  refresh();
  redirect("/admin/fundraisers");
}

/** Saves what a class's learners brought (save_fundraiser_amounts checks the teacher, the class and the learners). */
export async function saveAmounts(fundraiserId: string, classId: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(fundraiserId) || !isUuid(classId)) return fail(NOT_FOUND);
  const parsed = amountRowsSchema.safeParse(learnerFields(form, "amount-").map((f) => ({ studentId: f.studentId, amountCents: f.value })));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("save_fundraiser_amounts", {
    p_fundraiser: fundraiserId,
    p_class: classId,
    p_rows: parsed.data.map((r) => ({ student_id: r.studentId, amount_cents: r.amountCents })),
  });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}
