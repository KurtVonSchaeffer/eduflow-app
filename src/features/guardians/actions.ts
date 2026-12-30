"use server";

import { revalidatePath } from "@/lib/revalidate";
import { addChildSchema } from "@/features/auth/schemas";
import { PRIVACY_VERSION } from "@/features/privacy/policy";
import { viewOnlyFailure } from "@/features/schools/view-only";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { hashParent } from "@/lib/ip";
import { INVALID_LINK_CODE } from "@/lib/link-code";
import { PRIVACY_NOTICE_VERSION } from "@/features/privacy/notice";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";

/** Link another child to the signed-in parent. School matching is enforced inside redeem_link_code. */
export async function addChild(
  _prev: ActionResult<{ studentName: string }> | null,
  form: FormData,
): Promise<ActionResult<{ studentName: string }>> {
  const profile = await requireActionRole("parent");
  if (isActionFailure(profile)) return profile;

  const parsed = addChildSchema.safeParse({ code: form.get("code"), acceptPrivacy: form.get("acceptPrivacy") });
  if (!parsed.success) return fromZodError(parsed.error);
  if (!profile.school_id) return fail(INVALID_LINK_CODE);
  const viewOnly = await viewOnlyFailure(profile.school_id);
  if (viewOnly) return viewOnly;

  const admin = createAdminSupabase();
  const { data: studentId, error } = await admin.rpc("redeem_link_code", {
    p_code: parsed.data.code,
    p_parent: profile.id,
    p_ip_hash: hashParent(profile.id), // per-account limit: shared/mobile IPs never lock families out
  });
  if (error || !studentId) return fail(INVALID_LINK_CODE);

  // Should this fail, the dashboard asks the parent to accept instead.
  const supabase = await createServerSupabase();
  const { error: privacyError } = await supabase.rpc("accept_privacy_policy", { p_version: PRIVACY_VERSION });
  if (privacyError) console.error("could not record the accepted privacy policy", privacyError.message);
  const { error: consentError } = await supabase.rpc("record_learner_consent", {
    p_student: studentId,
    p_notice_version: PRIVACY_NOTICE_VERSION,
  });
  if (consentError) return fromDbError(consentError);

  const { data: student } = await admin.from("students").select("first_name, last_name").eq("id", studentId).single();
  revalidatePath("/parent", "layout");
  return ok({ studentName: student ? `${student.first_name} ${student.last_name}` : "Your child" });
}

/** Admin removes a guardian link (RLS: guardianships_admin_delete, own school only). */
export async function unlinkGuardian(parentId: string, studentId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("guardianships")
    .delete()
    .eq("parent_id", parentId)
    .eq("student_id", studentId)
    .select("parent_id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail("You do not have permission to do that.");
  revalidatePath(`/admin/students/${studentId}`);
  return ok(null);
}
