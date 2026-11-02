"use server";

import { revalidatePath } from "@/lib/revalidate";
import { after } from "next/server";
import { removeAnnouncementFiles } from "@/features/attachments/storage";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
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

/** School admins only (also enforced by RLS). Emails parents after saving when asked to. */
export async function createAnnouncement(
  _prev: ActionResult<{ id: string; emailed: boolean }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string; emailed: boolean }>> {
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
  if (a.emailParents) after(() => sendAnnouncementEmails(data.id));
  refresh();
  return ok({ id: data.id, emailed: a.emailParents });
}

export async function updateAnnouncement(
  id: string,
  _prev: ActionResult<{ id: string; emailed: boolean }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string; emailed: boolean }>> {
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
  return ok({ id, emailed: false });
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
