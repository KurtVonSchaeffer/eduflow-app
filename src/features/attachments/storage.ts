import "server-only";
import type { createServerSupabase } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createServerSupabase>>;

/**
 * Removes every stored file of an announcement just before it is deleted (the rows cascade,
 * the objects would not). Runs with the admin's own session, so storage RLS applies.
 * Best effort: a failure here never blocks the delete.
 */
export async function removeAnnouncementFiles(supabase: Supabase, announcementId: string): Promise<void> {
  const { data } = await supabase.from("attachments").select("path").eq("announcement_id", announcementId);
  const paths = (data ?? []).map((r) => r.path);
  if (paths.length) await supabase.storage.from("attachments").remove(paths);
}
