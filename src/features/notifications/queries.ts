import "server-only";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

/** Parents successfully emailed about an incident (RLS: admins of its school only). */
export async function countParentsEmailed(incidentId: string): Promise<number> {
  if (!isUuid(incidentId)) return 0;
  const supabase = await createServerSupabase();
  const { count, error } = await supabase
    .from("incident_notifications")
    .select("id", { count: "exact", head: true })
    .eq("incident_id", incidentId)
    .eq("status", "sent");
  if (error) throw error;
  return count ?? 0;
}
