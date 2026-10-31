import type { Database } from "@/lib/database.types";

/** One row from public.incident_alert_candidates(p_incident): a guardian of the incident's learner. */
export type AlertCandidate = Database["public"]["Functions"]["incident_alert_candidates"]["Returns"][number];

export type AlertRecipient = { guardianId: string; email: string; studentId: string; firstName: string; schoolName: string };

/**
 * Who gets the "new update" email: only for an approved incident, only when the school
 * has parent alerts on, and only parents whose account is active with a confirmed email,
 * who have alerts on and have not been emailed about this incident yet.
 */
export function selectAlertRecipients(candidates: readonly AlertCandidate[]): AlertRecipient[] {
  const seen = new Set<string>();
  const out: AlertRecipient[] = [];
  for (const c of candidates) {
    const email = c.email?.trim() ?? "";
    if (c.incident_status !== "approved" || !c.school_alerts) continue;
    if (!c.email_alerts || c.profile_status !== "active" || !c.email_confirmed || !email) continue;
    if (c.already_notified || seen.has(c.guardian_id)) continue;
    seen.add(c.guardian_id);
    out.push({ guardianId: c.guardian_id, email, studentId: c.student_id, firstName: c.student_first_name, schoolName: c.school_name });
  }
  return out;
}
