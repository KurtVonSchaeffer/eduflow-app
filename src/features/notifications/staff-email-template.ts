import type { Database } from "@/lib/database.types";
import { oneLine, renderEmail, type EmailContent } from "./email-template";

export type StaffNotificationKind = Database["public"]["Enums"]["staff_notification_kind"];

/**
 * Emails to staff about the review of an update:
 *   submitted         -> admins: a teacher submitted an update to review
 *   changes_requested -> the reporting teacher: an admin asked for changes
 *   approved          -> the reporting teacher: the update was shared with parents
 * POPIA: like the parent alert, it carries no incident details (no title, description,
 * note or summary) — only the learner's first name, the teacher's name, the school's
 * name and links. Staff read the update after signing in.
 */
export type StaffAlertInput = {
  kind: StaffNotificationKind;
  firstName: string;
  teacherName: string;
  schoolName: string;
  /** Absolute link to /admin/incidents/{id} (submitted) or /teacher/incidents/{id}. */
  incidentUrl: string;
  /** Absolute link to /admin/settings or /teacher/settings. */
  settingsUrl: string;
};

const OPT_OUT =
  "You are getting this email because email alerts are on for your EduFlow account. To turn these emails off, sign in and go to Settings:";

export function staffAlertEmail(input: StaffAlertInput): EmailContent {
  // Pick only the allowed fields so nothing else a caller passes can reach the email.
  const firstName = oneLine(input.firstName);
  const teacherName = oneLine(input.teacherName) || "A teacher";
  const schoolName = oneLine(input.schoolName);
  const { incidentUrl, settingsUrl } = input;
  const common = { schoolName, buttonUrl: incidentUrl, optOut: OPT_OUT, settingsUrl };

  switch (input.kind) {
    case "submitted":
      return renderEmail({
        ...common,
        subject: `Update to review: ${firstName}`,
        lead: `${teacherName} submitted an update about ${firstName}. Sign in to review it.`,
        buttonLabel: "Sign in to review it",
        linkLabel: "Review the update",
      });
    case "changes_requested":
      return renderEmail({
        ...common,
        subject: `Changes requested: ${firstName}`,
        lead: `Changes were requested on your update about ${firstName}. Sign in to see the note.`,
        buttonLabel: "Sign in to see the note",
        linkLabel: "See the note",
      });
    case "approved":
      return renderEmail({
        ...common,
        subject: `Shared with parents: ${firstName}`,
        lead: `Your update about ${firstName} was approved and shared with parents. Sign in to see it.`,
        buttonLabel: "Sign in to see it",
        linkLabel: "See the update",
      });
  }
}
