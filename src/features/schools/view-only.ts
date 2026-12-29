import "server-only";
import { sastToday } from "@/features/attendance/logic";
import { fail, fromDbError, type ActionFailure } from "@/lib/action-result";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { isViewOnly, VIEW_ONLY } from "./suspension";

/**
 * Why nothing may be added at this school, or null when it is not view-only. The database refuses what
 * people save as themselves; actions that save with the service key must ask here first.
 */
export async function viewOnlyFailure(schoolId: string): Promise<ActionFailure | null> {
  const { data, error } = await createAdminSupabase().from("schools").select("read_only_from").eq("id", schoolId).single();
  if (error) return fromDbError(error);
  return isViewOnly(data.read_only_from, sastToday(new Date())) ? fail(VIEW_ONLY) : null;
}
