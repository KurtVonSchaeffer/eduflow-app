import { oneLine, renderEmail, type EmailContent } from "@/features/notifications/email-template";
import { english, type Phrase, type Translator } from "@/lib/i18n";

export type ContactAlertKind = "message" | "photo" | "homework" | "fee" | "report" | "slip" | "slipReminder" | "feeReminder";

/** Each kind's subject and first line. */
const WORDING = {
  message: ["New message about {name}", "There is a new message about {name} in EduFlow. Sign in to see it."],
  photo: ["New photo of {name}", "There is a new photo of {name} in EduFlow. Sign in to see it."],
  homework: ["New homework for {name}", "There is new homework for {name} in EduFlow. Sign in to see it."],
  fee: ["New school fee for {name}", "There is a new school fee for {name} in EduFlow. Sign in to see it."],
  report: ["New report card for {name}", "There is a new report card for {name} in EduFlow. Sign in to see it."],
  slip: ["New permission slip for {name}", "There is a new permission slip for {name} in EduFlow. Sign in to see it."],
  slipReminder: ["Reminder: permission slip for {name}", "There is a permission slip waiting for your answer about {name} in EduFlow. Sign in to see it."],
  feeReminder: ["Reminder: school fees for {name}", "There is a school fee waiting to be paid for {name} in EduFlow. Sign in to see it."],
} as const satisfies Record<ContactAlertKind, readonly [subject: Phrase, lead: Phrase]>;

export type ContactAlertInput = {
  kind: ContactAlertKind;
  /** The learner, or all of the parent's children it concerns. */
  firstNames: readonly string[];
  schoolName: string;
  /** Absolute link to the conversation, or to the child's page. */
  url: string;
  settingsUrl: string;
};

const LISTS = { en: new Intl.ListFormat("en-ZA", { type: "conjunction" }), af: new Intl.ListFormat("af-ZA", { type: "conjunction" }) };

/** "New message", photo, homework or fee email. POPIA: only learners' first names and the school's name. */
export function contactAlertEmail(input: ContactAlertInput, t: Translator = english): EmailContent {
  const name = oneLine(LISTS[t.language].format(input.firstNames)); // "Ayanda and Lerato"
  const [subject, lead] = WORDING[input.kind];
  return renderEmail({
    schoolName: oneLine(input.schoolName),
    subject: t(subject, { name }),
    lead: t(lead, { name }),
    buttonLabel: t("Sign in to see it"),
    buttonUrl: input.url,
    linkLabel: t("Sign in to see it"),
    optOut: t("You are getting this email because email alerts are on for your EduFlow account. To turn these emails off, sign in and go to Settings:"),
    settingsUrl: input.settingsUrl,
    language: t.language,
  });
}
