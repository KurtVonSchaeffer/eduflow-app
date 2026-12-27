import "server-only";
import { publicEnv } from "@/lib/env";
import { sendAlert } from "@/features/push/send-alert";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { announcementEmail } from "./email-template";
import { translatorForEmail } from "@/lib/i18n/server";

/** Emails per second. Resend allows 10 requests a second; this leaves room for other emails. */
export const SEND_BATCH = 5;
export const BATCH_INTERVAL_MS = 1000;
/** Stop claiming well before the page's 300-second maxDuration; the admin can send the rest. */
export const SEND_BUDGET_MS = 240_000;

/**
 * Emails the parents queued for an announcement (title and a sign-in link only), a batch a
 * second, recording each outcome. Runs via after(). Never throws.
 */
export async function sendAnnouncementEmails(announcementId: string): Promise<void> {
  try {
    const supabase = createAdminSupabase();
    const { data: announcement, error } = await supabase.from("announcements").select("title, schools(name)").eq("id", announcementId).single();
    if (error) throw error;
    const site = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
    const details = {
      title: announcement.title,
      schoolName: announcement.schools?.name ?? "Your school",
      readUrl: `${site}/parent/announcements`,
      settingsUrl: `${site}/parent/settings`,
    };

    const deadline = Date.now() + SEND_BUDGET_MS;
    while (Date.now() < deadline) {
      const nextBatchAt = Date.now() + BATCH_INTERVAL_MS;
      const { data: batch, error: claimError } = await supabase.rpc("claim_announcement_emails", {
        p_announcement: announcementId,
        p_limit: SEND_BATCH,
      });
      if (claimError) throw claimError;
      if (!batch?.length) return;

      await Promise.all(
        batch.map(async ({ guardian_id, email }) => {
          const content = announcementEmail(details, await translatorForEmail(email));
          const result = await sendAlert({ to: email, ...content }, `${site}/parent/announcements`);
          const outcome = result.ok
            ? { status: "sent" as const, sent_at: new Date().toISOString() }
            : { status: "failed" as const, error: "skipped" in result ? "SMTP is not configured" : result.error.slice(0, 500) };
          const { error: updateError } = await supabase
            .from("announcement_emails")
            .update(outcome)
            .eq("announcement_id", announcementId)
            .eq("guardian_id", guardian_id);
          if (updateError) console.error("could not record email outcome", updateError.message);
        }),
      );
      await new Promise((resolve) => setTimeout(resolve, Math.max(0, nextBatchAt - Date.now())));
    }
    console.error("announcement emails ran out of time for", announcementId);
  } catch (err) {
    console.error("announcement emails failed for", announcementId, err instanceof Error ? err.message : err);
  }
}
