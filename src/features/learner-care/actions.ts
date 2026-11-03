"use server";

import { revalidatePath } from "@/lib/revalidate";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseContactForm, parseMedicalForm } from "./schemas";

const NO_PERMISSION = "You do not have permission to do that.";

function refresh(studentId: string) {
  revalidatePath(`/admin/students/${studentId}`);
  revalidatePath(`/teacher/students/${studentId}`);
  revalidatePath(`/parent/children/${studentId}`);
}

/**
 * Add (contactId null) or edit a learner's contact. Admins of the school and linked parents
 * of an active learner only (enforced by RLS); the database also caps contacts at 6 and
 * sets updated_by/updated_at and the audit entry.
 */
export async function saveContact(
  studentId: string,
  contactId: string | null,
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin", "parent");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id || !isUuid(studentId) || (contactId !== null && !isUuid(contactId))) return fail(NO_PERMISSION);
  const parsed = parseContactForm(form);
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  if (contactId === null) {
    const { error } = await supabase
      .from("student_contacts")
      .insert({ ...parsed.data, school_id: caller.school_id, student_id: studentId });
    if (error) return fromDbError(error); // P0001 carries the trigger's plain message, e.g. the 6-contact limit
  } else {
    const { data, error } = await supabase
      .from("student_contacts")
      .update(parsed.data)
      .eq("id", contactId)
      .eq("student_id", studentId)
      .select("id");
    if (error) return fromDbError(error);
    if (!data?.length) return fail(NO_PERMISSION);
  }
  refresh(studentId);
  return ok(null);
}

export async function deleteContact(studentId: string, contactId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin", "parent");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(studentId) || !isUuid(contactId)) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("student_contacts")
    .delete()
    .eq("id", contactId)
    .eq("student_id", studentId)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh(studentId);
  return ok(null);
}

/** Create or replace a learner's medical notes (admins of the school; linked parents of an active learner). */
export async function saveMedical(studentId: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin", "parent");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id || !isUuid(studentId)) return fail(NO_PERMISSION);
  const parsed = parseMedicalForm(form);
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("student_medical")
    .upsert({ ...parsed.data, student_id: studentId, school_id: caller.school_id }, { onConflict: "student_id" })
    .select("student_id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh(studentId);
  return ok(null);
}
