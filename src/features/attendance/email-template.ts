import { oneLine, renderEmail, type EmailContent } from "@/features/notifications/email-template";
import { english, type Translator } from "@/lib/i18n";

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
export function absenceAlertEmail(input: AbsenceAlertInput, t: Translator = english): EmailContent {
  const firstName = oneLine(input.firstName);
  const schoolName = oneLine(input.schoolName);
  return renderEmail({
    schoolName,
    subject: t("{name} was marked absent today", { name: firstName }),
    lead: t("{name} was marked absent today. Sign in for details.", { name: firstName }),
    buttonLabel: t("Sign in for details"),
    buttonUrl: input.childUrl,
    linkLabel: t("Sign in for details"),
    optOut: t("You are getting this email because email alerts are on for your EduFlow account. To turn these emails off, sign in and go to Settings:"),
    settingsUrl: input.settingsUrl,
    language: t.language,
  });
}
