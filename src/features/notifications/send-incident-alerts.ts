import "server-only";
import { mailEnv, publicEnv } from "@/lib/env";
import { sendAlert } from "@/features/push/send-alert";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { incidentAlertEmail } from "./email-template";
import { selectAlertRecipients } from "./recipients";
import { translatorForEmail } from "@/lib/i18n/server";

/**
 * Emails the parents of an approved incident's learner. Runs after the approval has
 * committed (via after()). Never throws: approval never depends on email delivery.
 *
 * Each guardian is first claimed in incident_notifications (unique per incident and
 * guardian), so a repeated approval, double submit or retry never emails anyone twice.
 */
export async function sendIncidentAlerts(incidentId: string): Promise<void> {
  if (!mailEnv()) {
    // Nothing is claimed, so turning SMTP on later does not mark these parents as emailed.
    console.warn("SMTP_URL/MAIL_FROM not set; parent email alerts skipped for incident", incidentId);
    return;
  }
  try {
    const supabase = createAdminSupabase();
    const { data: candidates, error } = await supabase.rpc("incident_alert_candidates", { p_incident: incidentId });
    if (error) throw error;
    const recipients = selectAlertRecipients(candidates ?? []);
    if (recipients.length === 0) return;

    const { data: claimed, error: claimError } = await supabase.rpc("claim_incident_notifications", {
      p_incident: incidentId,
      p_guardians: recipients.map((r) => r.guardianId),
    });
    if (claimError) throw claimError;
    const claimedIds = new Set(claimed ?? []);

    const site = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
    await Promise.all(
      recipients
        .filter((r) => claimedIds.has(r.guardianId))
        .map(async (r) => {
          const content = incidentAlertEmail(
            { firstName: r.firstName, schoolName: r.schoolName, childUrl: `${site}/parent/children/${r.studentId}`, settingsUrl: `${site}/parent/settings` },
            await translatorForEmail(r.email),
          );
          const result = await sendAlert({ to: r.email, ...content }, `${site}/parent/children/${r.studentId}`);
          const outcome = result.ok
            ? { status: "sent" as const, sent_at: new Date().toISOString(), error: null }
            : { status: "failed" as const, error: "skipped" in result ? "SMTP is not configured" : result.error.slice(0, 500) };
          const { error: updateError } = await supabase
            .from("incident_notifications")
            .update(outcome)
            .eq("incident_id", incidentId)
            .eq("guardian_id", r.guardianId);
          if (updateError) console.error("could not record email outcome", updateError.message);
        }),
    );
  } catch (err) {
    console.error("parent email alerts failed for incident", incidentId, err instanceof Error ? err.message : err);
  }
}
