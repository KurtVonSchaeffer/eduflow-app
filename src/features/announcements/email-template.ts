import { escapeHtml, type EmailContent } from "@/features/notifications/email-template";
import { english, type Translator } from "@/lib/i18n";

export type AnnouncementEmailInput = {
  title: string;
  schoolName: string;
  /** Absolute link to /parent/announcements. */
  readUrl: string;
  /** Absolute link to /parent/settings. */
  settingsUrl: string;
};

function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

/** Announcement email: the title and a sign-in link only — the body is read in EduFlow. */
export function announcementEmail(input: AnnouncementEmailInput, t: Translator = english): EmailContent {
  // Pick only the allowed fields so nothing else a caller passes (like the body) can reach the email.
  const title = oneLine(input.title);
  const schoolName = oneLine(input.schoolName);
  const { readUrl, settingsUrl } = input;

  const subject = t("New announcement: {title}", { title });
  const lead = t("{school} has posted a new announcement. Sign in to EduFlow to read it.", { school: schoolName });
  const signIn = t("Sign in to read it");
  const optOut = t("You are getting this email because email alerts are on for your EduFlow account. To turn these emails off, sign in and go to Settings:");

  const text = [title, "", lead, "", `${signIn}: ${readUrl}`, "", "—", `${optOut} ${settingsUrl}`, ""].join("\n");

  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="${t.language}">
<body style="margin:0;padding:24px;background:#f6f5f2;font-family:Arial,Helvetica,sans-serif;color:#1f2430;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;">
    <tr><td style="padding:28px;">
      <p style="margin:0 0 8px;font-size:13px;color:#5b6270;">${e(schoolName)}</p>
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">${e(title)}</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.5;">${e(lead)}</p>
      <a href="${e(readUrl)}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:#1f2430;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;">${e(signIn)}</a>
    </td></tr>
    <tr><td style="padding:16px 28px 24px;border-top:1px solid #ecebe6;font-size:12px;line-height:1.5;color:#5b6270;">
      ${e(optOut)} <a href="${e(settingsUrl)}" style="color:#1f2430;">${e(settingsUrl)}</a>
    </td></tr>
  </table>
</body>
</html>
`;

  return { subject, text, html };
}
