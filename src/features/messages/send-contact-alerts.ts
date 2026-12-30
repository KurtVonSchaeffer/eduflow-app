import "server-only";
import { BATCH_INTERVAL_MS, SEND_BATCH, SEND_BUDGET_MS } from "@/features/announcements/send-announcement-emails";
import { mailEnv, publicEnv } from "@/lib/env";
import { sendAlert } from "@/features/push/send-alert";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { continueAlerts } from "./continue-alerts";
import { contactAlertEmail, type ContactAlertKind } from "./email-template";
import { translatorsForEmails } from "@/lib/i18n/server";

type Alert = { email: string; school_name: string; first_names: string[]; path: string; portal: "parent" | "teacher"; reminder?: { school_id: string; parent_id: string } };

/**
 * Emails whoever a new message, photo, homework, fee, report card or permission slip is for (`id`: its row; for a
 * group charge, the batch; for reports, the release; for a fee reminder, the school). The database decides who that is and skips it while an earlier one is unread or recent.
 * Sends a few a second, as a fee can go to a whole school; out of time, a new request carries on from there. (The
 * office sends the rest of a fee reminder itself: who got one is on record.) Runs after the save (via after()) and never throws.
 */
export async function sendContactAlerts(kind: ContactAlertKind, id: string, start = 0): Promise<void> {
  if (!mailEnv()) {
    console.warn("SMTP_URL/MAIL_FROM not set; email skipped for", kind, id);
    return;
  }
  try {
    const alerts = await ALERTS[kind](id);
    const translatorFor = await translatorsForEmails(alerts.map((a) => a.email));
    const site = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "");
    const deadline = Date.now() + SEND_BUDGET_MS;
    for (let from = start; from < alerts.length; from += SEND_BATCH) {
      if (Date.now() >= deadline) {
        if (kind === "fee" || kind === "report") return await continueAlerts({ kind, id, from });
        throw new Error(`ran out of time with ${alerts.length - from} not sent`);
      }
      const nextBatchAt = Date.now() + BATCH_INTERVAL_MS;
      await Promise.all(
        alerts.slice(from, from + SEND_BATCH).map(async (a) => {
          const url = `${site}${a.path}`;
          const content = contactAlertEmail(
            { kind, firstNames: a.first_names, schoolName: a.school_name, url, settingsUrl: `${site}/${a.portal}/settings` },
            translatorFor(a.email),
          );
          if (a.reminder && !(await claimFeeReminder(a.reminder))) return;
          const result = await sendAlert({ to: a.email, ...content }, url); // logs its own failures
          if (a.reminder && !result.ok) await releaseFeeReminder(a.reminder);
        }),
      );
      if (from + SEND_BATCH < alerts.length) await new Promise((resolve) => setTimeout(resolve, Math.max(0, nextBatchAt - Date.now())));
    }
  } catch (err) {
    console.error("contact emails failed for", kind, id, err instanceof Error ? err.message : err);
  }
}

async function photoAlerts(id: string): Promise<Alert[]> {
  const { data, error } = await createAdminSupabase().rpc("photo_alert_recipients", { p_photo: id });
  if (error) throw error;
  return (data ?? []).map((r) => ({ ...r, first_names: [r.first_name], portal: "parent", path: `/parent/children/${r.student_id}` }));
}

async function messageAlerts(id: string): Promise<Alert[]> {
  const { data, error } = await createAdminSupabase().rpc("message_alert_recipients", { p_message: id });
  if (error) throw error;
  return (data ?? []).map((r) =>
    r.from_parent
      ? { ...r, first_names: [r.first_name], portal: "teacher", path: `/teacher/messages/${r.student_id}/${r.parent_id}` }
      : { ...r, first_names: [r.first_name], portal: "parent", path: `/parent/messages/${r.student_id}` },
  );
}

/** Recorded before the email goes out, and not sent if that fails, so no parent gets two fee reminders in a week. */
async function claimFeeReminder(reminder: NonNullable<Alert["reminder"]>): Promise<boolean> {
  const { error } = await createAdminSupabase().from("fee_reminder_emails").upsert({ ...reminder, sent_at: new Date().toISOString() });
  if (error) console.error("could not record a fee reminder, so it was not sent", error.message);
  return !error;
}

const RELEASE_TRIES = 3;

/** The email failed, so the parent can be reminded again. Tried a few times: left in place, it holds them back for a week. */
async function releaseFeeReminder(reminder: NonNullable<Alert["reminder"]>): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    const { error } = await createAdminSupabase().from("fee_reminder_emails").delete().match(reminder);
    if (!error) return;
    if (attempt === RELEASE_TRIES) return console.error("could not undo the record of a failed fee reminder", error.message);
    await new Promise((resolve) => setTimeout(resolve, BATCH_INTERVAL_MS));
  }
}

const PAGE = 1000; // PostgREST returns at most this many rows at once

/** One alert per parent, linked to the child's page, or to the dashboard for several children or a slip (answered there). */
async function familyAlerts(kind: "homework" | "fee" | "feeReminder" | "report" | "slip", id: string): Promise<Alert[]> {
  const supabase = createAdminSupabase();
  const alerts: Alert[] = [];
  for (let from = 0; ; from += PAGE) {
    const query =
      kind === "homework"
        ? supabase.rpc("homework_alert_recipients", { p_homework: id })
        : kind === "fee"
          ? supabase.rpc("fee_alert_recipients", { p_charge: id })
          : kind === "feeReminder"
            ? supabase.rpc("fee_reminder_recipients", { p_school: id })
            : kind === "report"
              ? supabase.rpc("report_alert_recipients", { p_release: id })
              : supabase.rpc("slip_alert_recipients", { p_slip: id });
    const { data, error } = await query.range(from, from + PAGE - 1);
    if (error) throw error;
    alerts.push(
      ...data.map((r): Alert => ({
        email: r.email,
        school_name: r.school_name,
        first_names: r.first_names,
        portal: "parent",
        path: kind !== "slip" && r.student_ids.length === 1 ? `/parent/children/${r.student_ids[0]}` : "/parent/dashboard",
        ...("parent_id" in r && { reminder: { school_id: id, parent_id: r.parent_id } }),
      })),
    );
    if (data.length < PAGE) return alerts;
  }
}

const ALERTS: Record<ContactAlertKind, (id: string) => Promise<Alert[]>> = {
  message: messageAlerts,
  photo: photoAlerts,
  homework: (id) => familyAlerts("homework", id),
  fee: (id) => familyAlerts("fee", id),
  feeReminder: (id) => familyAlerts("feeReminder", id),
  report: (id) => familyAlerts("report", id),
  slip: (id) => familyAlerts("slip", id),
  slipReminder: (id) => familyAlerts("slip", id),
};
