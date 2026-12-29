"use server";

import { after } from "next/server";
import { sendContactAlerts } from "@/features/messages/send-contact-alerts";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { chargeSchema, entrySchema, paymentDetailsSchema } from "./schemas";

/** Every action here is for school admins only, which RLS and charge_fees() also enforce. */
const NO_PERMISSION = "You do not have permission to do that.";

function refresh() {
  revalidatePath("/admin/fees", "layout");
  revalidatePath("/admin/students", "layout");
  revalidatePath("/parent", "layout");
}

/** Charges one fee to every active learner in the school, a grade or a class. */
export async function chargeFees(_prev: ActionResult<{ learners: number }> | null, form: FormData): Promise<ActionResult<{ learners: number }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const parsed = chargeSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const c = parsed.data;
  const batch = crypto.randomUUID();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("charge_fees", {
    p_audience: c.audience,
    p_grade: c.grade as number, // null unless a grade is charged; the generated type can't say so
    p_class: c.classId as string,
    p_description: c.description,
    p_amount_cents: c.amount,
    p_date: c.date,
    p_batch: batch,
    p_due: c.dueDate,
  });
  if (error) return fromDbError(error);
  after(() => sendContactAlerts("fee", batch));
  refresh();
  return ok({ learners: data });
}

/** Adds a payment, charge or discount to one learner's account. */
export async function addFeeEntry(studentId: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id || typeof studentId !== "string" || !isUuid(studentId)) return fail(NO_PERMISSION);
  const parsed = entrySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("fee_entries").insert({
    school_id: caller.school_id,
    student_id: studentId,
    amount_cents: parsed.data.amountCents,
    description: parsed.data.description,
    entry_date: parsed.data.date,
    due_date: parsed.data.dueDate,
    created_by: caller.id,
  }).select("id").single();
  if (error) return fromDbError(error);
  if (parsed.data.amountCents > 0) after(() => sendContactAlerts("fee", data.id));
  refresh();
  return ok(null);
}

/** Removes one line, or a whole group charge with every line it added. */
export async function removeFee(kind: "entry" | "batch", id: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (typeof id !== "string" || !isUuid(id)) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from(kind === "batch" ? "fee_batches" : "fee_entries").delete().eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh();
  return ok(null);
}

/** Emails parents with overdue fees; returns how many (remind_fees checks who, and that nobody gets two in a week). */
export async function remindFees(): Promise<ActionResult<number>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const school = caller.school_id;
  if (!school) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("remind_fees");
  if (error) return fromDbError(error);
  after(() => sendContactAlerts("feeReminder", school));
  refresh();
  return ok(data);
}

/** Notes or ends a payment arrangement: while there is one, the family gets no fee reminders. */
export async function setFeeArrangement(studentId: string, active: boolean): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id || typeof studentId !== "string" || !isUuid(studentId)) return fail(NO_PERMISSION);
  const table = (await createServerSupabase()).from("fee_arrangements");
  const { error } = active
    ? await table.insert({ school_id: caller.school_id, student_id: studentId, created_by: caller.id })
    : await table.delete().eq("student_id", studentId);
  if (error && error.code !== "23505") return fromDbError(error); // 23505: another administrator just noted it
  refresh();
  return ok(null);
}

/** What parents see under "How to pay". */
export async function savePaymentDetails(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail(NO_PERMISSION);
  const parsed = paymentDetailsSchema.safeParse(form.get("paymentDetails"));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("schools")
    .update({ fee_payment_details: parsed.data || null })
    .eq("id", caller.school_id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh();
  return ok(null);
}
