"use server";

import { revalidatePath } from "@/lib/revalidate";
import { fail, fromDbError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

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

/** School admins set the last day of the consent grace period. The change is audited in the database. */
export async function updateConsentGrace(
  _prev: ActionResult<{ endsOn: string }> | null,
  form: FormData,
): Promise<ActionResult<{ endsOn: string }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail(NO_PERMISSION);
  const endsOn = String(form.get("endsOn") ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endsOn)) return fail("Enter the date the grace period ends.");
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("schools")
    .update({ consent_grace_ends_on: endsOn })
    .eq("id", caller.school_id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  revalidatePath("/admin/privacy");
  return ok({ endsOn });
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
