"use server";

import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { revalidatePath } from "@/lib/revalidate";
import { fail, fromDbError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { sendContactAlerts } from "@/features/messages/send-contact-alerts";
import { viewOnlyFailure } from "@/features/schools/view-only";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import { ATTACHMENT_COLUMNS, toAttachment, type Attachment } from "./queries";
import {
  ATTACHMENT_KINDS,
  ATTACHMENT_MAX_BYTES,
  attachmentPath,
  displayFileName,
  isAttachmentMime,
  isImageMime,
  isPathFor,
  NOT_A_PHOTO,
  safeFileName,
  sniffMimeType,
  uploadProblem,
  WRONG_TYPE,
  type AttachmentKind,
} from "./rules";

/**
 * Uploads go straight from the browser to the private storage bucket (Vercel caps request
 * bodies at 4.5 MB, below the 5 MB limit), in three steps:
 *   1. prepareAttachmentUpload: checks the caller may add a file here and returns the path
 *   2. the browser uploads to that path with the user's own Supabase session (storage RLS
 *      allows it only in the caller's school folder, for an item they manage, with room left)
 *   3. registerAttachment: downloads the object, checks its size, magic bytes and stored type,
 *      then inserts the attachments row (table RLS + trigger check permission, school, path
 *      and the limit). Anything that fails is removed again.
 */

const NO_PERMISSION = "You do not have permission to do that.";
const BUCKET = "attachments";

export type AttachmentTarget = { kind: AttachmentKind; id: string };

function validTarget(t: AttachmentTarget): boolean {
  return !!t && ATTACHMENT_KINDS.includes(t.kind) && typeof t.id === "string" && isUuid(t.id);
}

function refresh(target: AttachmentTarget) {
  if (target.kind === "incident") {
    revalidatePath(`/teacher/incidents/${target.id}`);
    revalidatePath(`/admin/incidents/${target.id}`);
  } else if (target.kind === "learner") {
    revalidatePath(`/teacher/students/${target.id}`);
    revalidatePath(`/admin/students/${target.id}`);
  } else {
    revalidatePath("/admin/announcements");
    revalidatePath(`/admin/announcements/${target.id}`);
    revalidatePath("/teacher", "layout");
  }
  revalidatePath("/parent", "layout");
}

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

async function existingCount(supabase: Supabase, target: AttachmentTarget): Promise<number> {
  if (target.kind === "learner") return 0; // no limit
  const column = target.kind === "incident" ? "incident_id" : "announcement_id";
  const { count } = await supabase.from("attachments").select("id", { count: "exact", head: true }).eq(column, target.id);
  return count ?? 0;
}

async function mayAddTo(supabase: Supabase, target: AttachmentTarget): Promise<boolean> {
  if (target.kind === "learner") return !!(await supabase.rpc("sends_photos_of", { p_student: target.id })).data;
  const { data } = await supabase.rpc("manages_attachments_of", {
    p_incident: (target.kind === "incident" ? target.id : null) as string,
    p_announcement: (target.kind === "announcement" ? target.id : null) as string,
  });
  return !!data;
}

/** Step 1. `mime` is what the browser read from the file's first bytes; step 3 checks it again. */
export async function prepareAttachmentUpload(
  target: AttachmentTarget,
  file: { name: string; size: number; mime: string },
): Promise<ActionResult<{ path: string }>> {
  const me = await requireActionRole("teacher", "admin");
  if (isActionFailure(me)) return me;
  if (!me.school_id || !validTarget(target)) return fail(NO_PERMISSION);
  const mime = String(file?.mime ?? "");
  if (!isAttachmentMime(mime)) return fail(WRONG_TYPE);
  if (target.kind === "learner" && !isImageMime(mime)) return fail(NOT_A_PHOTO);
  const viewOnly = await viewOnlyFailure(me.school_id);
  if (viewOnly) return viewOnly;

  const supabase = await createServerSupabase();
  if (!(await mayAddTo(supabase, target))) return fail(NO_PERMISSION);

  const problem = uploadProblem({ size: Number(file.size) || 0 }, await existingCount(supabase, target));
  if (problem) return fail(problem);

  const name = safeFileName(String(file.name ?? ""), mime);
  return ok({ path: attachmentPath(me.school_id, target.kind, target.id, randomUUID(), name) });
}

/** Step 3. */
export async function registerAttachment(
  target: AttachmentTarget,
  path: string,
  fileName: string,
): Promise<ActionResult<Attachment>> {
  const me = await requireActionRole("teacher", "admin");
  if (isActionFailure(me)) return me;
  if (!me.school_id || !validTarget(target) || typeof path !== "string" || !isPathFor(path, me.school_id, target.kind, target.id)) {
    return fail(NO_PERMISSION);
  }

  const supabase = await createServerSupabase();
  const discard = async (message: string) => {
    await supabase.storage.from(BUCKET).remove([path]);
    return fail(message);
  };

  // Storage RLS: the uploader can read their own object until it is registered.
  const { data: blob, error: downloadError } = await supabase.storage.from(BUCKET).download(path);
  if (downloadError || !blob) return fail("The file did not upload. Please try again.");
  if (blob.size === 0) return discard("That file is empty.");
  if (blob.size > ATTACHMENT_MAX_BYTES) return discard("That file is bigger than 5 MB.");
  const mime = sniffMimeType(new Uint8Array(await blob.slice(0, 16).arrayBuffer()));
  if (!mime) return discard(WRONG_TYPE);
  if (target.kind === "learner" && !isImageMime(mime)) return discard(NOT_A_PHOTO);
  // Storage serves the file with the type it was uploaded as: it must be the real one.
  if (blob.type.split(";")[0].trim().toLowerCase() !== mime) return discard(WRONG_TYPE);

  const item = {
    incident: { incident_id: target.id },
    announcement: { announcement_id: target.id },
    learner: { student_id: target.id },
  }[target.kind];
  const { data, error } = await supabase
    .from("attachments")
    .insert({
      ...item,
      school_id: me.school_id,
      path,
      file_name: displayFileName(String(fileName ?? "")),
      size_bytes: blob.size,
      mime_type: mime,
      uploaded_by: me.id,
    })
    .select(ATTACHMENT_COLUMNS)
    .single();
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]);
    return fromDbError(error);
  }
  if (target.kind === "learner") after(() => sendContactAlerts("photo", data.id));
  refresh(target);
  return ok(toAttachment(data));
}

/** Removes the stored file, then its row. RLS decides who may: admins, or the uploading teacher while they can still edit. */
export async function removeAttachment(id: string): Promise<ActionResult<null>> {
  const me = await requireActionRole("teacher", "admin");
  if (isActionFailure(me)) return me;
  if (typeof id !== "string" || !isUuid(id)) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  const { data: row } = await supabase.from("attachments").select("path, incident_id, announcement_id, student_id").eq("id", id).maybeSingle();
  if (!row) return fail(NO_PERMISSION);
  const { data: allowed } = await supabase.rpc("attachment_path_deletable", { p_path: row.path });
  if (!allowed) return fail(NO_PERMISSION);

  const { error: storageError } = await supabase.storage.from(BUCKET).remove([row.path]);
  if (storageError) return fail("The file could not be removed. Please try again.");
  const { data, error } = await supabase.from("attachments").delete().eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  if (row.incident_id) refresh({ kind: "incident", id: row.incident_id });
  else if (row.student_id) refresh({ kind: "learner", id: row.student_id });
  else refresh({ kind: "announcement", id: row.announcement_id ?? "" });
  return ok(null);
}

/** Admins only (RLS): show or hide one incident file for the learner's parents. */
export async function setAttachmentShared(id: string, shared: boolean): Promise<ActionResult<null>> {
  const me = await requireActionRole("admin");
  if (isActionFailure(me)) return me;
  if (typeof id !== "string" || !isUuid(id)) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("attachments")
    .update({ shared_with_parents: shared === true })
    .eq("id", id)
    .select("incident_id");
  if (error) return fromDbError(error);
  const incidentId = data?.[0]?.incident_id;
  if (!incidentId) return fail(NO_PERMISSION);
  refresh({ kind: "incident", id: incidentId });
  return ok(null);
}
