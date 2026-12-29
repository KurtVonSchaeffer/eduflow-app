import "server-only";
import { allRows, PAGE } from "@/lib/all-rows";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

export type Attachment = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  sharedWithParents: boolean;
  uploadedBy: string | null;
  createdAt: string;
};

export const ATTACHMENT_COLUMNS = "id, file_name, mime_type, size_bytes, shared_with_parents, uploaded_by, created_at";

export type AttachmentRow = {
  id: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  shared_with_parents: boolean;
  uploaded_by: string | null;
  created_at: string;
};

export function toAttachment(r: AttachmentRow): Attachment {
  return {
    id: r.id,
    fileName: r.file_name,
    mimeType: r.mime_type,
    sizeBytes: r.size_bytes,
    sharedWithParents: r.shared_with_parents,
    uploadedBy: r.uploaded_by,
    createdAt: r.created_at,
  };
}

/** Oldest first, so files stay in the order they were added. */
export function sortAttachments(rows: AttachmentRow[] | null | undefined): Attachment[] {
  return (rows ?? []).map(toAttachment).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

/** Files on one incident or announcement that the caller may see (RLS). */
export async function listAttachments(target: { incidentId: string } | { announcementId: string }): Promise<Attachment[]> {
  const id = "incidentId" in target ? target.incidentId : target.announcementId;
  if (!isUuid(id)) return [];
  const supabase = await createServerSupabase();
  const column = "incidentId" in target ? "incident_id" : "announcement_id";
  const { data, error } = await supabase.from("attachments").select(ATTACHMENT_COLUMNS).eq(column, id);
  if (error) throw error;
  return sortAttachments(data);
}

const IDS_AT_ONCE = 100; // keeps the address short, and at 5 files each the answer complete

/** Files the caller may see on each of these incidents (parents: only shared files on approved updates). */
export async function listIncidentAttachments(incidentIds: string[]): Promise<Map<string, Attachment[]>> {
  const ids = incidentIds.filter(isUuid);
  const result = new Map<string, Attachment[]>();
  if (ids.length === 0) return result;
  const supabase = await createServerSupabase();
  for (let i = 0; i < ids.length; i += IDS_AT_ONCE) {
    const { data, error } = await supabase
      .from("attachments")
      .select("incident_id, id, file_name, mime_type, size_bytes, shared_with_parents, uploaded_by, created_at")
      .in("incident_id", ids.slice(i, i + IDS_AT_ONCE))
      .order("created_at")
      .order("id");
    if (error) throw error;
    for (const row of data) {
      if (!row.incident_id) continue;
      result.set(row.incident_id, [...(result.get(row.incident_id) ?? []), toAttachment(row)]);
    }
  }
  return result;
}

/** Photos sent straight to a learner's parents that the caller may see (RLS), newest first. */
export async function listLearnerPhotos(studentId: string): Promise<Attachment[]> {
  if (!isUuid(studentId)) return [];
  const supabase = await createServerSupabase();
  const photos = await allRows((after) =>
    supabase.from("attachments").select(ATTACHMENT_COLUMNS).eq("student_id", studentId).gt("id", after).order("id").limit(PAGE),
  );
  return photos.toSorted((a, b) => b.created_at.localeCompare(a.created_at)).map(toAttachment);
}

/** The caller teaches this learner and the school lets teachers send photos to parents. */
export async function canSendPhotosOf(studentId: string): Promise<boolean> {
  if (!isUuid(studentId)) return false;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("sends_photos_of", { p_student: studentId });
  if (error) throw error;
  return !!data;
}
