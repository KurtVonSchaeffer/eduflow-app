"use server";

import { revalidatePath } from "@/lib/revalidate";
import { viewOnlyFailure } from "@/features/schools/view-only";
import { fail, fromZodError, isActionFailure, ok, type ActionFailure, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import type { Profile } from "@/lib/roles";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { inviteStaffSchema } from "./schemas";

const EXISTS = "A user with that email already exists.";
const NO_PERMISSION = "You do not have permission to do that.";
const GENERIC = "Something went wrong. Please try again.";

function inviteRedirect() {
  return `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/auth/set-password`;
}

function refreshStaffPages() {
  revalidatePath("/admin/staff");
  revalidatePath("/super-admin", "layout");
}

/** A pending invite the caller may manage: same school (or super-admin), still invited, never a super-admin. */
async function loadManageableInvite(caller: Profile, profileId: string): Promise<Profile | ActionFailure> {
  const { data: target } = await createAdminSupabase().from("profiles").select("*").eq("id", profileId).maybeSingle();
  const sameSchool = caller.role === "super_admin" || target?.school_id === caller.school_id;
  if (!target || target.role === "super_admin" || !sameSchool) return fail(NO_PERMISSION);
  if (target.status !== "invited") return fail("That invitation has already been accepted.");
  return target;
}

export async function inviteStaff(
  _prev: ActionResult<{ email: string }> | null,
  form: FormData,
): Promise<ActionResult<{ email: string }>> {
  const caller = await requireActionRole("admin", "super_admin");
  if (isActionFailure(caller)) return caller;

  const parsed = inviteStaffSchema.safeParse({
    fullName: form.get("fullName"),
    email: form.get("email"),
    role: form.get("role") ?? "teacher",
    schoolId: form.get("schoolId") || undefined,
  });
  if (!parsed.success) return fromZodError(parsed.error);
  const { fullName, email, role } = parsed.data;

  // Admins always invite into their own school; any submitted schoolId is ignored.
  const schoolId = caller.role === "super_admin" ? parsed.data.schoolId : caller.school_id;
  if (!schoolId) return fail("Choose a school.");
  // A super-admin still may: a suspended school can need a new administrator, to export its records.
  const viewOnly = caller.role === "super_admin" ? null : await viewOnlyFailure(schoolId);
  if (viewOnly) return viewOnly;

  const admin = createAdminSupabase();
  const { data: existing } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
  if (existing) return fail(EXISTS);

  const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo: inviteRedirect(),
    data: { full_name: fullName },
  });
  if (error || !data.user) return fail(error?.code === "email_exists" ? EXISTS : GENERIC);

  const { error: profileError } = await admin
    .from("profiles")
    .insert({ id: data.user.id, school_id: schoolId, role, full_name: fullName, email, status: "invited" });
  if (profileError) {
    // 23505: this user already has a profile, so the account predates this invite — never delete it.
    if (profileError.code === "23505") return fail(EXISTS);
    console.error("invite profile insert failed", profileError);
    const { error: deleteError } = await admin.auth.admin.deleteUser(data.user.id);
    if (deleteError) console.error("could not remove auth user after failed invite", data.user.id, deleteError);
    return fail(GENERIC);
  }
  refreshStaffPages();
  return ok({ email });
}

export async function resendInvite(profileId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin", "super_admin");
  if (isActionFailure(caller)) return caller;
  const target = await loadManageableInvite(caller, profileId);
  if (isActionFailure(target)) return target;

  const { error } = await createAdminSupabase().auth.admin.inviteUserByEmail(target.email, {
    redirectTo: inviteRedirect(),
    data: { full_name: target.full_name },
  });
  if (error) {
    console.error("resend invite failed", error);
    return fail(GENERIC);
  }
  return ok(null);
}

export async function cancelInvite(profileId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin", "super_admin");
  if (isActionFailure(caller)) return caller;
  const target = await loadManageableInvite(caller, profileId);
  if (isActionFailure(target)) return target;

  // Deleting the auth user cascades to the profile.
  const { error } = await createAdminSupabase().auth.admin.deleteUser(target.id);
  if (error) {
    console.error("cancel invite failed", error);
    return fail(GENERIC);
  }
  refreshStaffPages();
  return ok(null);
}

/** For an administrator who lost their phone: removes their authenticator, so their next sign-in sets up a new one. */
export async function resetTwoFactor(profileId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin", "super_admin");
  if (isActionFailure(caller)) return caller;
  if (profileId === caller.id) return fail("Ask another administrator to reset your two-factor sign-in.");

  const admin = createAdminSupabase();
  const { data: target } = await admin.from("profiles").select("*").eq("id", profileId).maybeSingle();
  const sameSchool = caller.role === "super_admin" || target?.school_id === caller.school_id;
  if (!target || target.role !== "admin" || !sameSchool) return fail(NO_PERMISSION);

  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId: target.id });
  if (error) {
    console.error("list two-factor factors failed", error);
    return fail(GENERIC);
  }
  // Recorded first: no audit entry, no reset.
  const { error: auditError } = await admin.from("audit_log").insert({
    school_id: target.school_id, actor_id: caller.id, action: "profile.two_factor_reset", entity: "profile", entity_id: target.id,
  });
  if (auditError) {
    console.error("two-factor reset audit failed", auditError);
    return fail(GENERIC);
  }
  for (const factor of data.factors) {
    const { error: deleteError } = await admin.auth.admin.mfa.deleteFactor({ userId: target.id, id: factor.id });
    if (deleteError) {
      console.error("two-factor reset failed", deleteError);
      return fail(GENERIC);
    }
  }
  return ok(null);
}

export async function setStaffStatus(profileId: string, status: "active" | "deactivated"): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (profileId === caller.id) return fail("You cannot deactivate your own account.");

  // Server client: RLS and the profiles_guard trigger decide whether this admin may change this row.
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("profiles").update({ status }).eq("id", profileId).select("id");
  if (error) {
    console.error("set staff status failed", error);
    return fail(error.code === "P0001" ? error.message : NO_PERMISSION);
  }
  if (!data?.length) return fail(NO_PERMISSION);
  refreshStaffPages();
  return ok(null);
}
