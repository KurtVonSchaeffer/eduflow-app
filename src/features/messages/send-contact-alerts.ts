import "server-only";
import { mailEnv, publicEnv } from "@/lib/env";
import { sendMail } from "@/lib/mailer";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { contactAlertEmail } from "./email-template";

type Alert = { email: string; school_name: string; first_name: string; path: string; portal: "parent" | "teacher" };

/**
 * Emails whoever a new message or photo is for. The database decides who that is and skips it while
 * an earlier one is unread or recent. Runs after the save (via after()) and never throws.
 */
export async function sendContactAlerts(kind: "message" | "photo", id: string): Promise<void> {
  if (!mailEnv()) {
    console.warn("SMTP_URL/MAIL_FROM not set; email skipped for", kind, id);
    return;
  }
  try {
    const alerts = kind === "photo" ? await photoAlerts(id) : await messageAlerts(id);
    const site = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
    await Promise.all(
      alerts.map((a) =>
        // sendMail logs its own failures.
        sendMail({
          to: a.email,
          ...contactAlertEmail({
            kind,
            firstName: a.first_name,
            schoolName: a.school_name,
            url: `${site}${a.path}`,
            settingsUrl: `${site}/${a.portal}/settings`,
          }),
        }),
      ),
    );
  } catch (err) {
    console.error("contact emails failed for", kind, id, err instanceof Error ? err.message : err);
  }
}

async function photoAlerts(id: string): Promise<Alert[]> {
  const { data, error } = await createAdminSupabase().rpc("photo_alert_recipients", { p_photo: id });
  if (error) throw error;
  return (data ?? []).map((r) => ({ ...r, portal: "parent", path: `/parent/children/${r.student_id}` }));
}

async function messageAlerts(id: string): Promise<Alert[]> {
  const { data, error } = await createAdminSupabase().rpc("message_alert_recipients", { p_message: id });
  if (error) throw error;
  return (data ?? []).map((r) =>
    r.from_parent
      ? { ...r, portal: "teacher", path: `/teacher/messages/${r.student_id}/${r.parent_id}` }
      : { ...r, portal: "parent", path: `/parent/messages/${r.student_id}` },
  );
}
