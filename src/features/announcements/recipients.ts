import type { Database } from "@/lib/database.types";

/** One row from public.announcement_email_candidates(p_announcement). */
export type AnnouncementCandidate = Database["public"]["Functions"]["announcement_email_candidates"]["Returns"][number];

export type AnnouncementRecipient = { guardianId: string; email: string };

/**
 * Who gets the announcement email: nobody when the school has parent emails off;
 * otherwise each parent (once) whose account is active with a confirmed email and who
 * has email alerts on.
 */
export function selectAnnouncementRecipients(candidates: readonly AnnouncementCandidate[]): AnnouncementRecipient[] {
  const seen = new Set<string>();
  const out: AnnouncementRecipient[] = [];
  for (const c of candidates) {
    const email = c.email?.trim() ?? "";
    if (!c.school_alerts) continue;
    if (!c.email_alerts || c.profile_status !== "active" || !c.email_confirmed || !email) continue;
    if (seen.has(c.guardian_id)) continue;
    seen.add(c.guardian_id);
    out.push({ guardianId: c.guardian_id, email });
  }
  return out;
}
