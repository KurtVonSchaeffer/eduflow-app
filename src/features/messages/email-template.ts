import { oneLine, renderEmail, type EmailContent } from "@/features/notifications/email-template";

export type ContactAlertKind = "message" | "photo" | "homework" | "fee" | "report" | "slip" | "slipReminder" | "feeReminder";

const WHAT: Record<ContactAlertKind, string> = {
  message: "a new message about",
  photo: "a new photo of",
  homework: "new homework for",
  fee: "a new school fee for",
  report: "a new report card for",
  slip: "a new permission slip for",
  slipReminder: "a permission slip waiting for your answer about",
  feeReminder: "a school fee waiting to be paid for",
};
const REMINDERS: Partial<Record<ContactAlertKind, string>> = { slipReminder: "permission slip", feeReminder: "school fees" };

export type ContactAlertInput = {
  kind: ContactAlertKind;
  /** The learner, or all of the parent's children it concerns ("Ayanda and Lerato"). */
  firstName: string;
  schoolName: string;
  /** Absolute link to the conversation, or to the child's page. */
  url: string;
  settingsUrl: string;
};

/** "New message", photo, homework or fee email. POPIA: only learners' first names and the school's name. */
export function contactAlertEmail(input: ContactAlertInput): EmailContent {
  const firstName = oneLine(input.firstName);
  const what = WHAT[input.kind];
  const reminder = REMINDERS[input.kind];
  return renderEmail({
    schoolName: oneLine(input.schoolName),
    subject: reminder ? `Reminder: ${reminder} for ${firstName}` : `New ${what.replace(/^(a )?new /, "")} ${firstName}`,
    lead: `There is ${what} ${firstName} in EduFlow. Sign in to see it.`,
    buttonLabel: "Sign in to see it",
    buttonUrl: input.url,
    linkLabel: "Sign in to see it",
    optOut: "You are getting this email because email alerts are on for your EduFlow account. To turn these emails off, sign in and go to Settings:",
    settingsUrl: input.settingsUrl,
  });
}
