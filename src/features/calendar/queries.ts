import "server-only";
import type { Audience } from "@/features/announcements/schemas";
import { createServerSupabase } from "@/lib/supabase/server";

export type SchoolEvent = {
  id: string;
  title: string;
  details: string;
  startsOn: string;
  endsOn: string;
  /** "HH:MM", or null for an all-day event. */
  startTime: string | null;
  audience: Audience;
  grade: number | null;
  className: string | null;
};

/** Events that are not over on `today`, soonest first (RLS: only those meant for the caller). */
export async function listUpcomingEvents(today: string, limit = 200): Promise<SchoolEvent[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("school_events")
    .select("id, title, details, starts_on, ends_on, start_time, audience, grade, classes(name)")
    .gte("ends_on", today)
    .order("starts_on")
    .order("start_time", { nullsFirst: true })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    details: e.details,
    startsOn: e.starts_on,
    endsOn: e.ends_on,
    startTime: e.start_time?.slice(0, 5) ?? null,
    audience: e.audience,
    grade: e.grade,
    className: e.classes?.name ?? null,
  }));
}
