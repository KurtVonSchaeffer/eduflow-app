import "server-only";
import { mailEnv, publicEnv } from "@/lib/env";
import { sendAlert } from "@/features/push/send-alert";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { staffAlertEmail, type StaffNotificationKind } from "./staff-email-template";
import { selectStaffRecipients } from "./staff-recipients";

/**
 * Emails staff about a review event on an incident: admins when it is submitted, the
 * reporting teacher when changes are requested or it is approved. Runs after the change has
 * committed (via after()). Never throws: the review never depends on email delivery.
 * Each send is logged in staff_notifications.
 */
export async function sendStaffAlerts(incidentId: string, kind: StaffNotificationKind): Promise<void> {
  if (!mailEnv()) {
    console.warn("SMTP_URL/MAIL_FROM not set; staff email alerts skipped for incident", incidentId, kind);
    return;
  }
  try {
    const supabase = createAdminSupabase();
    const { data: candidates, error } = await supabase.rpc("staff_alert_candidates", { p_incident: incidentId, p_kind: kind });
    if (error) throw error;
    const recipients = selectStaffRecipients(kind, candidates ?? []);
    if (recipients.length === 0) return;

    const { data: rows, error: recordError } = await supabase.rpc("record_staff_notifications", {
      p_incident: incidentId,
      p_kind: kind,
      p_recipients: recipients.map((r) => r.recipientId),
    });
    if (recordError) throw recordError;
    const rowFor = new Map((rows ?? []).map((row) => [row.recipient_id, row.id]));

    const site = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
    const portal = kind === "submitted" ? "admin" : "teacher";
    await Promise.all(
      recipients
        .filter((r) => rowFor.has(r.recipientId))
        .map(async (r) => {
          const content = staffAlertEmail({
            kind,
            firstName: r.firstName,
            teacherName: r.teacherName,
            schoolName: r.schoolName,
            incidentUrl: `${site}/${portal}/incidents/${incidentId}`,
            settingsUrl: `${site}/${portal}/settings`,
          });
          const result = await sendAlert({ to: r.email, ...content }, `${site}/${portal}/incidents/${incidentId}`);
          const outcome = result.ok
            ? { status: "sent" as const, error: null }
            : { status: "failed" as const, error: "skipped" in result ? "SMTP is not configured" : result.error.slice(0, 500) };
          const { error: updateError } = await supabase
            .from("staff_notifications")
            .update(outcome)
            .eq("id", rowFor.get(r.recipientId)!);
          if (updateError) console.error("could not record staff email outcome", updateError.message);
        }),
    );
  } catch (err) {
    console.error("staff email alerts failed for incident", incidentId, kind, err instanceof Error ? err.message : err);
  }
}
