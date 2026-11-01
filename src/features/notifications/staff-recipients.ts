import type { Database } from "@/lib/database.types";
import type { StaffNotificationKind } from "./staff-email-template";

/** One row from public.staff_alert_candidates(p_incident, p_kind). */
export type StaffAlertCandidate = Database["public"]["Functions"]["staff_alert_candidates"]["Returns"][number];

export type StaffAlertRecipient = {
  recipientId: string;
  email: string;
  firstName: string;
  teacherName: string;
  schoolName: string;
};

type IncidentStatus = Database["public"]["Enums"]["incident_status"];

/** The incident status each event belongs to; once the incident has moved on, nobody is emailed. */
export const STATUS_FOR_KIND: Record<StaffNotificationKind, IncidentStatus> = {
  submitted: "submitted",
  changes_requested: "rejected",
  approved: "approved",
};

/**
 * Who gets a staff email: only while the incident is still in the event's status, and only
 * staff whose account is active with a confirmed email and who have alerts on.
 */
export function selectStaffRecipients(kind: StaffNotificationKind, candidates: readonly StaffAlertCandidate[]): StaffAlertRecipient[] {
  const seen = new Set<string>();
  const out: StaffAlertRecipient[] = [];
  for (const c of candidates) {
    const email = c.email?.trim() ?? "";
    if (c.incident_status !== STATUS_FOR_KIND[kind]) continue;
    if (!c.email_alerts || c.profile_status !== "active" || !c.email_confirmed || !email) continue;
    if (seen.has(c.recipient_id)) continue;
    seen.add(c.recipient_id);
    out.push({
      recipientId: c.recipient_id,
      email,
      firstName: c.student_first_name,
      teacherName: c.teacher_name,
      schoolName: c.school_name,
    });
  }
  return out;
}
