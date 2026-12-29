"use server";

import { revalidatePath } from "@/lib/revalidate";
import { after } from "next/server";
import { removeAnnouncementFiles } from "@/features/attachments/storage";
import { viewOnlyFailure } from "@/features/schools/view-only";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { mailEnv } from "@/lib/env";
import { isUuid } from "@/lib/ids";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseAnnouncementForm } from "./schemas";
import { sendAnnouncementEmails } from "./send-announcement-emails";

const NO_PERMISSION = "You do not have permission to do that.";

function refresh(id?: string) {
  revalidatePath("/admin/announcements");
  if (id) revalidatePath(`/admin/announcements/${id}`);
  revalidatePath("/teacher", "layout");
  revalidatePath("/parent", "layout");
}

type EmailStatus = "none" | "sending" | "failed";

/** Queues the parents' emails and sends them after the response. */
async function startEmails(announcementId: string): Promise<EmailStatus> {
  if (!mailEnv()) {
    console.warn("SMTP_URL/MAIL_FROM not set; announcement emails skipped for", announcementId);
    return "failed";
  }
  const { data: queued, error } = await createAdminSupabase().rpc("queue_announcement_emails", { p_announcement: announcementId });
  if (error) {
    console.error("could not queue announcement emails for", announcementId, error.message);
    return "failed";
  }
  if (!queued) return "none";
  after(() => sendAnnouncementEmails(announcementId));
  return "sending";
}

/** School admins only (also enforced by RLS). Emails parents after saving when asked to. */
export async function createAnnouncement(
  _prev: ActionResult<{ id: string; emails: EmailStatus }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string; emails: EmailStatus }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail(NO_PERMISSION);
  const parsed = parseAnnouncementForm(form);
  if (!parsed.success) return fromZodError(parsed.error);
  const a = parsed.data;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("announcements")
    .insert({
      school_id: caller.school_id,
      title: a.title,
      body: a.body,
      audience: a.audience,
      grade: a.grade,
      class_id: a.classId,
      pinned: a.pinned,
    })
    .select("id")
    .single();
  if (error) return fromDbError(error);
  const emails = a.emailParents ? await startEmails(data.id) : "none";
  refresh();
  return ok({ id: data.id, emails });
}

export async function updateAnnouncement(
  id: string,
  _prev: ActionResult<{ id: string; emails: EmailStatus }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string; emails: EmailStatus }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id)) return fail(NO_PERMISSION);
  const parsed = parseAnnouncementForm(form);
  if (!parsed.success) return fromZodError(parsed.error);
  const a = parsed.data;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("announcements")
    .update({ title: a.title, body: a.body, audience: a.audience, grade: a.grade, class_id: a.classId, pinned: a.pinned })
    .eq("id", id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh(id);
  return ok({ id, emails: "none" });
}

/** Emails the parents an earlier send did not reach (failed, or cut off). */
export async function retryAnnouncementEmails(id: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id) || !caller.school_id) return fail(NO_PERMISSION);
  const viewOnly = await viewOnlyFailure(caller.school_id);
  if (viewOnly) return viewOnly;
  // The service role sends the emails, so check here that the announcement is this admin's school's.
  const supabase = await createServerSupabase();
  const { data: own } = await supabase.from("announcements").select("id").eq("id", id).eq("school_id", caller.school_id).maybeSingle();
  if (!own) return fail(NO_PERMISSION);
  if (!mailEnv()) return fail("Email is not set up. Please contact support.");

  const { data: queued, error } = await createAdminSupabase().rpc("retry_announcement_emails", { p_announcement: id });
  if (error) return fromDbError(error);
  if (!queued) return fail("These emails are already being sent.");
  after(() => sendAnnouncementEmails(id));
  revalidatePath("/admin/announcements");
  return ok(null);
}

export async function deleteAnnouncement(id: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id)) return fail(NO_PERMISSION);
  const supabase = await createServerSupabase();
  await removeAnnouncementFiles(supabase, id);
  const { data, error } = await supabase.from("announcements").delete().eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh(id);
  return ok(null);
}
