import "server-only";
import { sortAttachments, type Attachment, type AttachmentRow } from "@/features/attachments/queries";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import { gradesInUse } from "./audience";
import type { EmailSummary } from "./email-summary";
import type { Audience } from "./schemas";

export type Announcement = {
  id: string;
  title: string;
  body: string;
  audience: Audience;
  grade: number | null;
  classId: string | null;
  /** Null when the caller cannot see the class (or it has none). */
  className: string | null;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  /** Files the caller may see (RLS), oldest first. */
  attachments: Attachment[];
};

const COLUMNS =
  "id, title, body, audience, grade, class_id, pinned, created_at, updated_at, classes(name), attachments(id, file_name, mime_type, size_bytes, shared_with_parents, uploaded_by, created_at)";

type Row = {
  id: string;
  title: string;
  body: string;
  audience: Audience;
  grade: number | null;
  class_id: string | null;
  pinned: boolean;
  created_at: string;
  updated_at: string;
  classes: { name: string } | null;
  attachments: AttachmentRow[] | null;
};

function toAnnouncement(r: Row): Announcement {
  return {
    id: r.id,
    title: r.title,
    body: r.body,
    audience: r.audience,
    grade: r.grade,
    classId: r.class_id,
    className: r.classes?.name ?? null,
    pinned: r.pinned,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    attachments: sortAttachments(r.attachments),
  };
}

/**
 * Announcements the caller may read (RLS: admins their school's; teachers and parents
 * only those meant for them). `pinnedFirst` puts pinned ones on top; otherwise newest first.
 */
export async function listAnnouncements({ limit, pinnedFirst = false }: { limit?: number; pinnedFirst?: boolean } = {}): Promise<Announcement[]> {
  const supabase = await createServerSupabase();
  let query = supabase.from("announcements").select(COLUMNS);
  if (pinnedFirst) query = query.order("pinned", { ascending: false });
  query = query.order("created_at", { ascending: false });
  if (limit) query = query.limit(limit);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []).map(toAnnouncement);
}

export async function getAnnouncement(id: string): Promise<Announcement | null> {
  if (!isUuid(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("announcements").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? toAnnouncement(data) : null;
}

/** Email progress by announcement id; announcements that were not emailed are left out (admins only). */
export async function getAnnouncementEmailSummaries(ids: readonly string[]): Promise<Map<string, EmailSummary>> {
  if (ids.length === 0) return new Map();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("announcement_email_summary", { p_announcements: [...ids] });
  if (error) throw error;
  return new Map((data ?? []).map((r) => [r.announcement_id, { total: r.total, sent: r.sent, sending: r.sending }]));
}

export type AudienceOptions = { grades: number[]; classes: { id: string; name: string }[] };

/** Grades present in the school's active classes, and those classes, for the audience picker (admins). */
export async function listAudienceOptions(): Promise<AudienceOptions> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("classes")
    .select("id, name, grade")
    .is("archived_at", null)
    .order("academic_year", { ascending: false })
    .order("name");
  if (error) throw error;
  const classes = data ?? [];
  return { grades: gradesInUse(classes), classes: classes.map((c) => ({ id: c.id, name: c.name })) };
}
