/**
 * "New update" email sent to parents when an administrator approves an incident.
 * POPIA: deliberately carries no incident details (no title, summary, type or date) —
 * only the learner's first name, the school's name and links. Parents read the update
 * after signing in.
 */
export type IncidentAlertInput = {
  firstName: string;
  schoolName: string;
  /** Absolute link to /parent/children/{id}. */
  childUrl: string;
  /** Absolute link to /parent/settings. */
  settingsUrl: string;
};

export type EmailContent = { subject: string; text: string; html: string };

const HTML_ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => HTML_ESCAPES[c]);
}

function oneLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").replace(/\s{2,}/g, " ").trim();
}

export function incidentAlertEmail(input: IncidentAlertInput): EmailContent {
  // Pick only the allowed fields so nothing else a caller passes can reach the email.
  const firstName = oneLine(input.firstName);
  const schoolName = oneLine(input.schoolName);
  const { childUrl, settingsUrl } = input;

  const subject = `New update about ${firstName}`;
  const lead = `${schoolName} has shared a new update about ${firstName}. Sign in to EduFlow to read it.`;
  const optOut = "You are getting this email because email alerts are on for your EduFlow account. To turn these emails off, sign in and go to Settings:";

  const text = [lead, "", `Read the update: ${childUrl}`, "", "—", `${optOut} ${settingsUrl}`, ""].join("\n");

  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="en">
<body style="margin:0;padding:24px;background:#f6f5f2;font-family:Arial,Helvetica,sans-serif;color:#1f2430;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:16px;">
    <tr><td style="padding:28px;">
      <p style="margin:0 0 8px;font-size:13px;color:#5b6270;">${e(schoolName)}</p>
      <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">${e(subject)}</h1>
      <p style="margin:0 0 24px;font-size:15px;line-height:1.5;">${e(lead)}</p>
      <a href="${e(childUrl)}" style="display:inline-block;padding:14px 24px;border-radius:999px;background:#1f2430;color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;">Sign in to read it</a>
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
