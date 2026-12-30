import "server-only";
import { mailEnv, publicEnv } from "@/lib/env";
import { sendAlert } from "@/features/push/send-alert";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { absenceAlertEmail } from "./email-template";
import { selectAbsenceRecipients } from "./recipients";
import { translatorForEmail } from "@/lib/i18n/server";

/**
 * Emails the parents of learners newly marked absent on today's register. Runs after the save
 * has committed (via after()). Never throws: saving a register never depends on email delivery.
 * save_register only reports learners who were not already absent that day, so re-saving the
 * same register does not email again.
 */
export async function sendAbsenceAlerts(classId: string, date: string, studentIds: readonly string[]): Promise<void> {
  if (studentIds.length === 0) return;
  if (!mailEnv()) {
    console.warn("SMTP_URL/MAIL_FROM not set; absence emails skipped for class", classId);
    return;
  }
  try {
    const supabase = createAdminSupabase();
    const { data, error } = await supabase.rpc("absence_alert_candidates", {
      p_class: classId,
      p_date: date,
      p_students: [...studentIds],
    });
    if (error) throw error;
    const recipients = selectAbsenceRecipients(data ?? []);
    if (recipients.length === 0) return;

    const site = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
    await Promise.all(
      recipients.map(async (r) => {
        const content = absenceAlertEmail(
          { firstName: r.firstName, schoolName: r.schoolName, childUrl: `${site}/parent/children/${r.studentId}`, settingsUrl: `${site}/parent/settings` },
          await translatorForEmail(r.email),
        );
        const result = await sendAlert({ to: r.email, ...content }, `${site}/parent/children/${r.studentId}`);
        if (!result.ok && !("skipped" in result)) console.error("absence email failed for a guardian", r.guardianId);
      }),
    );
  } catch (err) {
    console.error("absence emails failed for class", classId, err instanceof Error ? err.message : err);
  }
}
