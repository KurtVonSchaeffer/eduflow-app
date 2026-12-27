"use server";

import { revalidatePath } from "@/lib/revalidate";
import { fail, fromDbError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { LANGUAGES } from "@/lib/i18n";

const NO_PERMISSION = "You do not have permission to do that.";

/** Checkbox inputs send "on" when ticked and nothing when not. */
function checked(form: FormData, name: string): boolean {
  return form.get(name) === "on";
}

/** School admins only (also enforced by RLS and schools_guard). */
export async function updateSchoolEmailAlerts(
  _prev: ActionResult<{ enabled: boolean }> | null,
  form: FormData,
): Promise<ActionResult<{ enabled: boolean }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail(NO_PERMISSION);
  const enabled = checked(form, "parentEmailAlerts");

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("schools")
    .update({ parent_email_alerts: enabled })
    .eq("id", caller.school_id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  revalidatePath("/admin/settings");
  revalidatePath("/parent/settings");
  return ok({ enabled });
}

/** School admins only: email parents when their child is marked absent (default off). */
export async function updateSchoolAbsenceAlerts(
  _prev: ActionResult<{ enabled: boolean }> | null,
  form: FormData,
): Promise<ActionResult<{ enabled: boolean }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail(NO_PERMISSION);
  const enabled = checked(form, "parentAbsenceAlerts");

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("schools")
    .update({ parent_absence_alerts: enabled })
    .eq("id", caller.school_id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  revalidatePath("/admin/settings");
  return ok({ enabled });
}

/** School admins only: let class teachers and parents contact each other directly (default off). */
export async function updateSchoolDirectContact(
  _prev: ActionResult<{ enabled: boolean }> | null,
  form: FormData,
): Promise<ActionResult<{ enabled: boolean }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail(NO_PERMISSION);
  const enabled = checked(form, "directParentContact");

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("schools")
    .update({ direct_parent_contact: enabled })
    .eq("id", caller.school_id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  revalidatePath("/admin/settings");
  revalidatePath("/teacher", "layout");
  revalidatePath("/parent", "layout");
  return ok({ enabled });
}

/**
 * The caller's own email alerts (profiles_guard: only the account holder may change them).
 * One switch covers every email EduFlow sends them: parent updates, or staff review emails.
 */
export async function updateMyEmailAlerts(
  _prev: ActionResult<{ enabled: boolean }> | null,
  form: FormData,
): Promise<ActionResult<{ enabled: boolean }>> {
  const caller = await requireActionRole("parent", "teacher", "admin");
  if (isActionFailure(caller)) return caller;
  const enabled = checked(form, "emailAlerts");

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .update({ email_alerts: enabled })
    .eq("id", caller.id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  revalidatePath(`/${caller.role}/settings`);
  return ok({ enabled });
}

/** The language a parent reads EduFlow and its emails in (profiles_guard: only the account holder may change it). */
export async function updateMyLanguage(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await requireActionRole("parent");
  if (isActionFailure(caller)) return caller;
  const language = LANGUAGES.find((l) => l.value === form.get("language"))?.value;
  if (!language) return fail("Choose a language.");
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("profiles").update({ language }).eq("id", caller.id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  revalidatePath("/parent", "layout");
  return ok(null);
}
