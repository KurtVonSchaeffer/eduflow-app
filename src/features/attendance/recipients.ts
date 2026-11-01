import type { Database } from "@/lib/database.types";

/** One row from public.absence_alert_candidates(): a guardian of a learner marked absent. */
export type AbsenceCandidate = Database["public"]["Functions"]["absence_alert_candidates"]["Returns"][number];

export type AbsenceRecipient = { guardianId: string; email: string; studentId: string; firstName: string; schoolName: string };

/**
 * Who gets the "marked absent" email: only while the learner is still marked absent, only when
 * the school has absence emails on, and only parents whose account is active with a confirmed
 * email and who have email alerts on. One email per parent per learner.
 */
export function selectAbsenceRecipients(candidates: readonly AbsenceCandidate[]): AbsenceRecipient[] {
  const seen = new Set<string>();
  const out: AbsenceRecipient[] = [];
  for (const c of candidates) {
    const email = c.email?.trim() ?? "";
    if (c.attendance_status !== "absent" || !c.school_alerts) continue;
    if (!c.email_alerts || c.profile_status !== "active" || !c.email_confirmed || !email) continue;
    const key = `${c.guardian_id}:${c.student_id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ guardianId: c.guardian_id, email, studentId: c.student_id, firstName: c.student_first_name, schoolName: c.school_name });
  }
  return out;
}
