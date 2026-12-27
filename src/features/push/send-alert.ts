import "server-only";
import { sendNotification } from "web-push";
import { publicEnv, pushEnv } from "@/lib/env";
import { sendMail, type MailMessage, type MailResult } from "@/lib/mailer";
import { createAdminSupabase } from "@/lib/supabase/admin";

const MAX_DEVICES = 5; // each person's newest devices
const TTL_SECONDS = 24 * 60 * 60; // a phone that is off for longer misses it
const TIMEOUT_MS = 10_000;

/** Sends an alert email, and the same one-line subject to any device where the person turned notifications on. */
export async function sendAlert(message: MailMessage, url: string): Promise<MailResult> {
  const [mail] = await Promise.all([sendMail(message), sendPush(message.to, message.subject, url)]);
  return mail;
}

/** Never throws: a notification is an extra, the email is what is recorded. */
async function sendPush(email: string, body: string, url: string): Promise<void> {
  const keys = pushEnv();
  if (!keys) return;
  try {
    const supabase = createAdminSupabase();
    const { data, error } = await supabase
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth, profiles!inner(email)")
      .eq("profiles.email", email)
      .order("created_at", { ascending: false })
      .limit(MAX_DEVICES);
    if (error) throw error;
    await Promise.all(
      data.map(async (s) => {
        try {
          await sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ body, url }), {
            vapidDetails: { subject: publicEnv().NEXT_PUBLIC_SITE_URL, ...keys },
            TTL: TTL_SECONDS,
            timeout: TIMEOUT_MS,
          });
        } catch (err) {
          const status = (err as { statusCode?: number }).statusCode;
          // The person signed out, or removed the app or its permission.
          if (status === 404 || status === 410) await supabase.from("push_subscriptions").delete().eq("id", s.id);
          else console.error("notification failed:", status ?? (err instanceof Error ? err.message : err));
        }
      }),
    );
  } catch (err) {
    console.error("notifications failed:", err instanceof Error ? err.message : err);
  }
}
