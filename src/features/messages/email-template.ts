import { oneLine, renderEmail, type EmailContent } from "@/features/notifications/email-template";

export type ContactAlertInput = {
  kind: "message" | "photo";
  firstName: string;
  schoolName: string;
  /** Absolute link to the conversation, or to the child's page. */
  url: string;
  settingsUrl: string;
};

/** "New message" or "New photo" email. POPIA: only the learner's first name and the school's name. */
export function contactAlertEmail(input: ContactAlertInput): EmailContent {
  const firstName = oneLine(input.firstName);
  const what = input.kind === "photo" ? "photo of" : "message about";
  return renderEmail({
    schoolName: oneLine(input.schoolName),
    subject: `New ${what} ${firstName}`,
    lead: `There is a new ${what} ${firstName} in EduFlow. Sign in to see it.`,
    buttonLabel: "Sign in to see it",
    buttonUrl: input.url,
    linkLabel: "Sign in to see it",
    optOut: "You are getting this email because email alerts are on for your EduFlow account. To turn these emails off, sign in and go to Settings:",
    settingsUrl: input.settingsUrl,
  });
}
