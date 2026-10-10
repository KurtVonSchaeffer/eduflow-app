"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { addChildSchema } from "@/features/auth/schemas";
import { fail, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { hashIp } from "@/lib/ip";
import { INVALID_LINK_CODE } from "@/lib/link-code";
import { createAdminSupabase } from "@/lib/supabase/admin";

/** Link another child to the signed-in parent. School matching is enforced inside redeem_link_code. */
export async function addChild(
  _prev: ActionResult<{ studentName: string }> | null,
  form: FormData,
): Promise<ActionResult<{ studentName: string }>> {
  const profile = await requireActionRole("parent");
  if (isActionFailure(profile)) return profile;

  const parsed = addChildSchema.safeParse({ code: form.get("code") });
  if (!parsed.success) return fromZodError(parsed.error);

  const admin = createAdminSupabase();
  const { data: studentId, error } = await admin.rpc("redeem_link_code", {
    p_code: parsed.data.code,
    p_parent: profile.id,
    p_ip_hash: hashIp(await headers()),
  });
  if (error || !studentId) return fail(INVALID_LINK_CODE);

  const { data: student } = await admin.from("students").select("first_name, last_name").eq("id", studentId).single();
  revalidatePath("/parent", "layout");
  return ok({ studentName: student ? `${student.first_name} ${student.last_name}` : "Your child" });
}
