"use server";

import { randomUUID } from "node:crypto";
import { storageName } from "@/features/attachments/rules";
import { viewOnlyFailure } from "@/features/schools/view-only";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { isPlanMime, PLAN_WRONG_TYPE, planFileName, planMimeType, planSchema, planSizeProblem, planType, type PlanDetails } from "./rules";

const BUCKET = "learning-plans";
const NOT_FOUND = "That learning plan could not be found.";
const STALE_UPLOAD_MS = 60 * 60 * 1000;

function refresh() {
  revalidatePath("/teacher/plans");
  revalidatePath("/admin/plans");
}

/** Removes the caller's own uploads that never became a plan, such as when the connection dropped. */
async function clearStaleUploads(folder: string): Promise<void> {
  const uploads = (await createServerSupabase()).storage.from(BUCKET);
  const { data, error } = await uploads.list(folder);
  if (error) return console.error("list stale learning plan uploads failed", error);
  const stale = data.filter((f) => f.created_at && Date.parse(f.created_at) < Date.now() - STALE_UPLOAD_MS).map((f) => `${folder}/${f.name}`);
  if (stale.length === 0) return;
  const { error: removeError } = await uploads.remove(stale);
  if (removeError) console.error("remove stale learning plan uploads failed", removeError);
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
  const viewOnly = await viewOnlyFailure(me.school_id);
  if (viewOnly) return viewOnly;
  const folder = `${me.school_id}/${me.id}`;
  await clearStaleUploads(folder);
  return ok({ path: `${folder}/${randomUUID()}-${storageName(String(file.name ?? ""), planType(mime).extension)}` });
}

/**
 * Checks what arrived, then adds the plan with its own copy of the checked bytes. Only the server can
 * write that copy or add a plan, so what was checked is what colleagues download.
 */
export async function savePlan(details: PlanDetails, path: string, fileName: string): Promise<ActionResult<null>> {
  const me = await requireActionRole("teacher", "admin");
  if (isActionFailure(me)) return me;
  const parsed = planSchema.safeParse(details);
  if (!parsed.success) return fromZodError(parsed.error);
  // RLS checks the whole path again; this keeps the download and removal below to the caller's own folder.
  if (!me.school_id || typeof path !== "string" || !path.startsWith(`${me.school_id}/${me.id}/`)) return fail(NOT_FOUND);
  const viewOnly = await viewOnlyFailure(me.school_id);
  if (viewOnly) return viewOnly;

  const uploads = (await createServerSupabase()).storage.from(BUCKET);
  const { data: blob, error: downloadError } = await uploads.download(path);
  if (downloadError || !blob) return fail("The file did not upload. Please try again.");
  const result = await addCheckedPlan(parsed.data, { schoolId: me.school_id, ownerId: me.id }, new Uint8Array(await blob.arrayBuffer()), String(fileName ?? ""));
  // The upload is finished with either way. If this fails, clearStaleUploads tries again later.
  const { error: removeError } = await uploads.remove([path]);
  if (removeError) console.error("remove learning plan upload failed", removeError);
  if (result.ok) refresh();
  return result;
}

async function addCheckedPlan(details: PlanDetails, owner: { schoolId: string; ownerId: string }, bytes: Uint8Array, fileName: string): Promise<ActionResult<null>> {
  const problem = planSizeProblem(bytes.length);
  if (problem) return fail(problem);
  const mime = planMimeType(bytes);
  if (!mime) return fail(PLAN_WRONG_TYPE);

  const admin = createAdminSupabase();
  const path = `${owner.schoolId}/plans/${randomUUID()}-${storageName(fileName, planType(mime).extension)}`;
  const { error: uploadError } = await admin.storage.from(BUCKET).upload(path, bytes, { contentType: mime, upsert: false });
  if (uploadError) {
    console.error("store learning plan failed", uploadError);
    return fail("The file could not be saved. Please try again.");
  }
  const { error } = await admin.from("learning_plans").insert({
    ...details,
    school_id: owner.schoolId,
    owner_id: owner.ownerId,
    path,
    file_name: planFileName(fileName, mime),
    size_bytes: bytes.length,
    mime_type: mime,
  });
  if (!error) return ok(null);
  await removeCheckedFile(path);
  return fromDbError(error);
}

/** A checked file no plan points to can't be opened by anyone, so a failure here is only logged. */
async function removeCheckedFile(path: string): Promise<void> {
  const { error } = await createAdminSupabase().storage.from(BUCKET).remove([path]);
  if (error) console.error("remove learning plan file failed", path, error);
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

/** Removes a plan (RLS: its owner, or an admin while it is shared). Its file goes only once the plan has. */
export async function removePlan(id: string): Promise<ActionResult<null>> {
  const me = await requireActionRole("teacher", "admin");
  if (isActionFailure(me)) return me;
  if (!isUuid(id)) return fail(NOT_FOUND);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("learning_plans").delete().eq("id", id).select("path");
  if (error) return fromDbError(error);
  if (data.length === 0) return fail(NOT_FOUND);
  await removeCheckedFile(data[0].path);
  refresh();
  return ok(null);
}
