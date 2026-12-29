import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";

const HEAD_COUNT = { count: "exact" as const, head: true };

/**
 * Updates waiting for review in the admin's school (RLS scopes incidents to it).
 * A badge must never break the page, so errors count as zero.
 */
export async function countAwaitingReview(): Promise<number> {
  const supabase = await createServerSupabase();
  const { count, error } = await supabase.from("incidents").select("id", HEAD_COUNT).eq("status", "submitted");
  if (error) console.error("could not count updates awaiting review", error.message);
  return count ?? 0;
}

/** Parents waiting for the school to decide on deleting their child's records. Errors count as zero. */
export async function countDeletionRequests(): Promise<number> {
  const supabase = await createServerSupabase();
  const { count, error } = await supabase.from("deletion_requests").select("id", HEAD_COUNT).eq("status", "pending");
  if (error) console.error("could not count deletion requests", error.message);
  return count ?? 0;
}

/** The teacher's own updates with changes requested (status 'rejected'). Errors count as zero. */
export async function countChangesRequested(teacherId: string): Promise<number> {
  const supabase = await createServerSupabase();
  const { count, error } = await supabase
    .from("incidents")
    .select("id", HEAD_COUNT)
    .eq("reported_by", teacherId)
    .eq("status", "rejected");
  if (error) console.error("could not count updates with changes requested", error.message);
  return count ?? 0;
}
