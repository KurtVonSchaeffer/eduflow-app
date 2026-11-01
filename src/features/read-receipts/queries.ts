import "server-only";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import { chunk, type ParentRead } from "./logic";

const IN_FILTER_CHUNK = 100;

/**
 * Of the given approved updates, the ones the signed-in parent has already read.
 * Parent pages only: RLS limits a parent to their own read rows (admins would see everyone's).
 */
export async function readIncidentIds(incidentIds: readonly string[]): Promise<Set<string>> {
  const ids = incidentIds.filter((id) => isUuid(id));
  const read = new Set<string>();
  if (ids.length === 0) return read;
  const supabase = await createServerSupabase();
  const results = await Promise.all(
    chunk(ids, IN_FILTER_CHUNK).map((part) => supabase.from("incident_reads").select("incident_id").in("incident_id", part)),
  );
  for (const { data, error } of results) {
    if (error) throw error;
    for (const r of data ?? []) read.add(r.incident_id);
  }
  return read;
}

/**
 * Record that the signed-in parent has seen these updates. The database records only the
 * caller's own children's approved updates; first read wins. A failure is
 * logged, not thrown: a missed receipt must never stop a parent reading their child's page.
 */
export async function markIncidentsRead(incidentIds: readonly string[]): Promise<void> {
  const ids = incidentIds.filter((id) => isUuid(id));
  if (ids.length === 0) return;
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("mark_incidents_read", { p_incidents: ids });
  if (error) console.error("mark_incidents_read failed", error.message);
}

/**
 * Record that the signed-in teacher or parent has seen these announcements (the database
 * skips any not meant for them, and admins). Logged, not thrown, on failure.
 */
export async function markAnnouncementsRead(announcementIds: readonly string[]): Promise<void> {
  const ids = announcementIds.filter((id) => isUuid(id));
  if (ids.length === 0) return;
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("mark_announcements_read", { p_announcements: ids });
  if (error) console.error("mark_announcements_read failed", error.message);
}

/** Linked parents of an incident's learner and when each read it (admins of its school only). */
export async function getIncidentReadSummary(incidentId: string): Promise<ParentRead[]> {
  if (!isUuid(incidentId)) return [];
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("incident_read_summary", { p_incident: incidentId });
  if (error) throw error;
  return (data ?? []).map((r) => ({ parentId: r.parent_id, fullName: r.full_name, readAt: r.read_at ?? null }));
}

/** Parents who have seen each announcement, keyed by id (admins of its school only). */
export async function getAnnouncementSeenCounts(announcementIds: readonly string[]): Promise<Map<string, number>> {
  const ids = announcementIds.filter((id) => isUuid(id));
  const counts = new Map<string, number>();
  if (ids.length === 0) return counts;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("announcement_seen_counts", { p_announcements: ids });
  if (error) throw error;
  for (const r of data ?? []) counts.set(r.announcement_id, r.parents);
  return counts;
}
