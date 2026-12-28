"use server";

import { randomUUID } from "node:crypto";
import { displayFileName, storageName } from "@/features/attachments/rules";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { isPlanMime, PLAN_WRONG_TYPE, planMimeType, planSchema, planSizeProblem, planType, type PlanDetails } from "./rules";

const BUCKET = "learning-plans";
const NOT_FOUND = "That learning plan could not be found.";

function refresh() {
  revalidatePath("/teacher/plans");
  revalidatePath("/admin/plans");
}

/**
 * As for attachments, the browser uploads straight to private storage: this checks the details and
 * says where to put the file, and savePlan then checks what actually arrived.
 */
export async function preparePlanUpload(details: PlanDetails, file: { name: string; size: number; mime: string }): Promise<ActionResult<{ path: string }>> {
  const me = await requireActionRole("teacher", "admin");
  if (isActionFailure(me)) return me;
  if (!me.school_id) return fail("You do not have permission to do that.");
  const parsed = planSchema.safeParse(details);
  if (!parsed.success) return fromZodError(parsed.error);
  const mime = String(file?.mime ?? "");
  if (!isPlanMime(mime)) return fail(PLAN_WRONG_TYPE);
  const problem = planSizeProblem(Number(file.size) || 0);
  if (problem) return fail(problem);
  return ok({ path: `${me.school_id}/${me.id}/${randomUUID()}-${storageName(String(file.name ?? ""), planType(mime).extension)}` });
}

/** Adds the plan once its file has arrived and is what it says it is; otherwise the file is removed again. */
export async function savePlan(details: PlanDetails, path: string, fileName: string): Promise<ActionResult<null>> {
  const me = await requireActionRole("teacher", "admin");
  if (isActionFailure(me)) return me;
  const parsed = planSchema.safeParse(details);
  if (!parsed.success) return fromZodError(parsed.error);
  // RLS checks the whole path again; this keeps the download and removal below to the caller's own folder.
  if (!me.school_id || typeof path !== "string" || !path.startsWith(`${me.school_id}/${me.id}/`)) return fail(NOT_FOUND);

  const supabase = await createServerSupabase();
  const { data: taken, error: takenError } = await supabase.from("learning_plans").select("id").eq("path", path).maybeSingle();
  if (takenError) return fromDbError(takenError);
  if (taken) return fail("That learning plan was already added.");
  const discard = async <T,>(result: T): Promise<T> => {
    await supabase.storage.from(BUCKET).remove([path]);
    return result;
  };
  const { data: blob, error: downloadError } = await supabase.storage.from(BUCKET).download(path);
  if (downloadError || !blob) return fail("The file did not upload. Please try again.");
  const problem = planSizeProblem(blob.size);
  if (problem) return discard(fail(problem));
  const mime = planMimeType(new Uint8Array(await blob.arrayBuffer()));
  // Storage serves the file with the type it was uploaded as: it must be the real one.
  if (!mime || blob.type.split(";")[0].trim().toLowerCase() !== mime) return discard(fail(PLAN_WRONG_TYPE));

  const { error } = await supabase.from("learning_plans").insert({
    ...parsed.data,
    school_id: me.school_id,
    owner_id: me.id,
    path,
    file_name: displayFileName(String(fileName ?? "")),
    size_bytes: blob.size,
    mime_type: mime,
  });
  if (error) return discard(fromDbError(error));
  refresh();
  return ok(null);
}

/** Shares a plan with the school's teachers, or stops sharing it (RLS: its owner only). */
export async function setPlanShared(id: string, shared: boolean): Promise<ActionResult<null>> {
  const me = await requireActionRole("teacher", "admin");
  if (isActionFailure(me)) return me;
  if (!isUuid(id) || typeof shared !== "boolean") return fail(NOT_FOUND);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("learning_plans").update({ shared }).eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (data.length === 0) return fail(NOT_FOUND);
  refresh();
  return ok(null);
}

/** Removes a plan's file, then its row (RLS: its owner, or an admin when it is shared). */
export async function removePlan(id: string): Promise<ActionResult<null>> {
  const me = await requireActionRole("teacher", "admin");
  if (isActionFailure(me)) return me;
  if (!isUuid(id)) return fail(NOT_FOUND);
  const supabase = await createServerSupabase();
  const { data: plan } = await supabase.from("learning_plans").select("path, owner_id").eq("id", id).maybeSingle();
  if (!plan || (plan.owner_id !== me.id && me.role !== "admin")) return fail(NOT_FOUND);
  const { error: storageError } = await supabase.storage.from(BUCKET).remove([plan.path]);
  if (storageError) return fail("The file could not be removed. Please try again.");
  const { data, error } = await supabase.from("learning_plans").delete().eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (data.length === 0) return fail(NOT_FOUND);
  refresh();
  return ok(null);
}
