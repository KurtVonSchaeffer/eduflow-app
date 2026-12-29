import "server-only";
import { mailEnv } from "@/lib/env";

export type MailMessage = { to: string; subject: string; text: string; html: string };
export type MailResult = { ok: true } | { ok: false; skipped: true } | { ok: false; error: string };

type Transport = { sendMail(message: MailMessage & { from: string }): Promise<unknown> };
type LoadTransport = (smtpUrl: string) => Promise<Transport>;

let cached: { url: string; transport: Transport } | null = null;

/** nodemailer is loaded lazily so environments without SMTP never touch it. */
const loadNodemailer: LoadTransport = async (smtpUrl) => {
  if (cached?.url === smtpUrl) return cached.transport;
  const nodemailer = await import("nodemailer");
  // Nodemailer waits minutes by default; one stuck connection would hold up every other email.
  const timeouts = "connectionTimeout=15000&greetingTimeout=15000&socketTimeout=15000";
  const transport = nodemailer.createTransport(`${smtpUrl}${smtpUrl.includes("?") ? "&" : "?"}${timeouts}`);
  cached = { url: smtpUrl, transport };
  return transport;
};

const RETRY_AFTER_MS = 3000;

/** The mail server turned the email away for now (a 4xx reply, such as too many at once), so it did not go out. */
function refusedForNow(err: unknown): boolean {
  const code = (err as { responseCode?: number }).responseCode ?? 0;
  return code >= 400 && code < 500;
}

/**
 * Sends one email over SMTP (SMTP_URL, from MAIL_FROM), trying once more if refused for now. Never throws.
 * Without SMTP_URL (local development) it logs a warning and skips.
 */
export async function sendMail(message: MailMessage, load: LoadTransport = loadNodemailer): Promise<MailResult> {
  const env = mailEnv();
  if (!env) {
    console.warn("SMTP_URL/MAIL_FROM not set; email skipped:", message.subject);
    return { ok: false, skipped: true };
  }
  try {
    const transport = await load(env.smtpUrl);
    const send = () => transport.sendMail({ from: env.from, ...message });
    await send().catch(async (err) => {
      if (!refusedForNow(err)) throw err;
      await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS));
      await send();
    });
    return { ok: true };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    console.error("email send failed:", error);
    return { ok: false, error };
  }
}
