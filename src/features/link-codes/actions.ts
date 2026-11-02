"use server";

import { revalidatePath } from "@/lib/revalidate";
import { fromDbError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

/** Returns the new code once; only its hash is stored. Authorization is enforced in the DB function. */
export async function generateLinkCode(studentId: string): Promise<ActionResult<{ code: string }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("generate_link_code", { p_student: studentId });
  if (error) return fromDbError(error);
  revalidatePath(`/admin/students/${studentId}`);
  return ok({ code: data });
}

export async function revokeLinkCode(studentId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("revoke_link_code", { p_student: studentId });
  if (error) return fromDbError(error);
  revalidatePath(`/admin/students/${studentId}`);
  return ok(null);
}
