import { oneLine, renderEmail, type EmailContent } from "@/features/notifications/email-template";

export type AbsenceAlertInput = {
  firstName: string;
  schoolName: string;
  /** Absolute link to /parent/children/{id}. */
  childUrl: string;
  /** Absolute link to /parent/settings. */
  settingsUrl: string;
};

/**
 * "Marked absent" email to a parent. POPIA: carries only the learner's first name and the
 * school's name, never the note or the class.
 */
export function absenceAlertEmail(input: AbsenceAlertInput): EmailContent {
  const firstName = oneLine(input.firstName);
  const schoolName = oneLine(input.schoolName);
  return renderEmail({
    schoolName,
    subject: `${firstName} was marked absent today`,
    lead: `${firstName} was marked absent today. Sign in for details.`,
    buttonLabel: "Sign in for details",
    buttonUrl: input.childUrl,
    linkLabel: "Sign in for details",
    optOut: "You are getting this email because email alerts are on for your EduFlow account. To turn these emails off, sign in and go to Settings:",
    settingsUrl: input.settingsUrl,
  });
}
