"use server";

import { after } from "next/server";
import { sendContactAlerts } from "@/features/messages/send-contact-alerts";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { feeDatesSchema, feeItemsSchema } from "./structure-schemas";

/** Every action here is for school admins only, which RLS and charge_fee_structure() also enforce. */
const NO_PERMISSION = "You do not have permission to do that.";
const CHARGED = "This has already been charged. Remove its charges on the School fees page first.";

/** Sets when a year's fees must be paid. They can't change once anything has been charged. */
export async function saveFeeDates(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail(NO_PERMISSION);
  const parsed = feeDatesSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const { year, dueDates } = parsed.data;
  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("fee_structures")
    .insert({ school_id: caller.school_id, year, due_dates: dueDates, created_by: caller.id });
  if (error && error.code !== "23505") return fromDbError(error);
  if (error) {
    // The year has dates already.
    const { data, error: updateError } = await supabase
      .from("fee_structures")
      .update({ due_dates: dueDates })
      .eq("school_id", caller.school_id)
      .eq("year", year)
      .select("id");
    if (updateError) return fromDbError(updateError);
    if (!data?.length) return fail(CHARGED);
  }
  revalidatePath("/admin/fees/structure");
  return ok(null);
}

/** Adds a fee to a year: one line for the whole school, or one for each grade that has an amount. */
export async function addFeeItems(structureId: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const school = caller.school_id;
  if (!school || typeof structureId !== "string" || !isUuid(structureId)) return fail(NO_PERMISSION);
  const parsed = feeItemsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const { description, inParts, items } = parsed.data;
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("fee_structure_items").insert(
    items.map((i) => ({
      school_id: school,
      structure_id: structureId,
      description,
      grade: i.grade,
      amount_cents: i.amountCents,
      in_parts: inParts,
      created_by: caller.id,
    })),
  );
  if (error) return fromDbError(error);
  revalidatePath("/admin/fees/structure");
  return ok(null);
}

/** Takes a fee out of the year. Not once it has been charged. */
export async function removeFeeItem(id: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (typeof id !== "string" || !isUuid(id)) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("fee_structure_items").delete().eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(CHARGED);
  revalidatePath("/admin/fees/structure");
  return ok(null);
}

/** Charges the year's fees to every learner who doesn't have them yet, if they still come to the total confirmed; returns how many. */
export async function chargeFeeStructure(id: string, totalCents: number): Promise<ActionResult<number>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (typeof id !== "string" || !isUuid(id)) return fail(NO_PERMISSION);
  if (!Number.isSafeInteger(totalCents)) return fail("Reload the page and try again.");
  const run = crypto.randomUUID();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("charge_fee_structure", { p_structure: id, p_run: run, p_total: totalCents });
  if (error) {
    revalidatePath("/admin/fees/structure"); // shows what it comes to now
    return fromDbError(error);
  }
  after(() => sendContactAlerts("fee", run));
  revalidatePath("/admin/fees", "layout");
  revalidatePath("/admin/students", "layout");
  revalidatePath("/parent", "layout");
  return ok(data);
}
