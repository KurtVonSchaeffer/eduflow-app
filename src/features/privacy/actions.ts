"use server";

import { revalidatePath } from "@/lib/revalidate";
import { fail, fromDbError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { PRIVACY_VERSION, REASON_MAX } from "./policy";
import { PRIVACY_NOTICE_VERSION } from "./notice";

const NOT_FOUND = "That could not be found.";
const NO_PERMISSION = "You do not have permission to do that.";
const FILES_AT_ONCE = 100;

function refreshLearner(studentId: string) {
  revalidatePath(`/parent/children/${studentId}`);
  revalidatePath(`/admin/students/${studentId}`);
  revalidatePath("/admin/privacy");
  revalidatePath("/parent", "layout");
}

/** The signed-in parent accepts the current policy, for all their children. */
export async function acceptPrivacyPolicy(): Promise<ActionResult<null>> {
  const me = await requireActionRole("parent");
  if (isActionFailure(me)) return me;
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("accept_privacy_policy", { p_version: PRIVACY_VERSION });
  if (error) return fromDbError(error);
  revalidatePath("/parent", "layout");
  return ok(null);
}

export async function recordConsent(studentId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("parent", "admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(studentId)) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("record_learner_consent", {
    p_student: studentId,
    p_notice_version: PRIVACY_NOTICE_VERSION,
  });
  if (error) return fromDbError(error);
  refreshLearner(studentId);
  return ok(null);
}

export async function withdrawConsent(studentId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("parent");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(studentId)) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("withdraw_learner_consent", { p_student: studentId });
  if (error) return fromDbError(error);
  refreshLearner(studentId);
  return ok(null);
}

/** A parent asks the school to delete their child's records (the database checks it is their child). */
export async function requestDeletion(studentId: string): Promise<ActionResult<null>> {
  const me = await requireActionRole("parent");
  if (isActionFailure(me)) return me;
  if (!isUuid(studentId)) return fail(NOT_FOUND);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("request_learner_deletion", { p_student: studentId });
  if (error) return fromDbError(error);
  revalidatePath(`/parent/children/${studentId}`);
  return ok(null);
}

export async function refuseDeletion(requestId: string, reason: string): Promise<ActionResult<null>> {
  const me = await requireActionRole("admin");
  if (isActionFailure(me)) return me;
  if (!isUuid(requestId) || typeof reason !== "string") return fail(NOT_FOUND);
  if (reason.trim().length > REASON_MAX) return fail(`Keep the reason to ${REASON_MAX} characters or fewer.`);
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("refuse_learner_deletion", { p_request: requestId, p_reason: reason });
  if (error) return fromDbError(error);
  revalidatePath("/admin", "layout");
  return ok(null);
}

/**
 * Deletes the learner's files, then every row about them. In this order a failure never leaves files
 * nobody can find: the request stays open, can no longer be refused, and trying again finishes the
 * job. The database decides whether the caller may do this, before any file is touched.
 */
export async function approveDeletion(requestId: string): Promise<ActionResult<null>> {
  const me = await requireActionRole("admin");
  if (isActionFailure(me)) return me;
  if (!isUuid(requestId)) return fail(NOT_FOUND);
  const supabase = await createServerSupabase();
  const { data: paths, error: listError } = await supabase.rpc("start_learner_deletion", { p_request: requestId });
  if (listError) return fromDbError(listError);
  revalidatePath("/admin", "layout"); // also when a step below fails: the page shows it has started

  const files = createAdminSupabase().storage.from("attachments"); // admins cannot open files on drafts themselves
  for (let i = 0; i < paths.length; i += FILES_AT_ONCE) {
    const { error } = await files.remove(paths.slice(i, i + FILES_AT_ONCE));
    if (error) {
      console.error("could not remove a learner's files", error.message);
      return fail("Not every file could be removed, so the records are still here. Please try again.");
    }
  }

  const { error } = await supabase.rpc("approve_learner_deletion", { p_request: requestId });
  return error ? fromDbError(error) : ok(null);
}

async function removeQueuedFiles(studentId?: string): Promise<ActionResult<null>> {
  const supabase = await createServerSupabase();
  let query = supabase.from("attachment_deletion_queue").select("path").is("removed_at", null);
  if (studentId) query = query.eq("student_id", studentId);
  const { data: queued, error: queueError } = await query;
  if (queueError) return fromDbError(queueError);
  const paths = (queued ?? []).map((q) => q.path);
  if (paths.length === 0) return ok(null);

  const admin = createAdminSupabase();
  const { error: storageError } = await admin.storage.from("attachments").remove(paths);
  if (storageError) {
    for (const path of paths) {
      await supabase.rpc("mark_attachment_deletion_failed", { p_path: path, p_error: storageError.message });
    }
    return fail("The learner was anonymised, but some files could not be removed. Retry file deletion.");
  }
  const { error: markError } = await supabase.rpc("mark_attachment_deletions_removed", { p_paths: paths });
  if (markError) return fromDbError(markError);
  return ok(null);
}

export async function actionDeletion(requestId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(requestId)) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  const { data: req } = await supabase
    .from("data_subject_requests")
    .select("student_id")
    .eq("id", requestId)
    .maybeSingle();
  if (!req) return fail(NO_PERMISSION);

  const { error } = await supabase.rpc("action_learner_deletion", { p_request: requestId });
  if (error) return fromDbError(error);

  const files = await removeQueuedFiles(req.student_id);
  refreshLearner(req.student_id);
  return files;
}

export async function retryAttachmentDeletions(): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const result = await removeQueuedFiles();
  revalidatePath("/admin/privacy");
  return result;
}
