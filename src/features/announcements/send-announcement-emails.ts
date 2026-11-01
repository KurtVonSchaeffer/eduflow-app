import "server-only";
import { mailEnv, publicEnv } from "@/lib/env";
import { sendMail } from "@/lib/mailer";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { announcementEmail } from "./email-template";
import { selectAnnouncementRecipients } from "./recipients";

/**
 * Emails the parents an announcement is meant for (title and a sign-in link only).
 * Runs after the announcement has been saved (via after()). Never throws: saving an
 * announcement never depends on email delivery. Only called when an announcement is
 * created with "Also email parents" ticked, so nobody is emailed again on edit.
 */
export async function sendAnnouncementEmails(announcementId: string): Promise<void> {
  if (!mailEnv()) {
    console.warn("SMTP_URL/MAIL_FROM not set; announcement emails skipped for", announcementId);
    return;
  }
  try {
    const supabase = createAdminSupabase();
    const { data: candidates, error } = await supabase.rpc("announcement_email_candidates", { p_announcement: announcementId });
    if (error) throw error;
    const rows = candidates ?? [];
    const recipients = selectAnnouncementRecipients(rows);
    if (recipients.length === 0) return;

    const site = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
    const content = announcementEmail({
      title: rows[0].title,
      schoolName: rows[0].school_name,
      readUrl: `${site}/parent/announcements`,
      settingsUrl: `${site}/parent/settings`,
    });
    const results = await Promise.all(recipients.map((r) => sendMail({ to: r.email, ...content })));
    const failed = results.filter((r) => !r.ok).length;
    if (failed > 0) console.error(`announcement ${announcementId}: ${failed} of ${results.length} emails failed`);
  } catch (err) {
    console.error("announcement emails failed for", announcementId, err instanceof Error ? err.message : err);
  }
}
