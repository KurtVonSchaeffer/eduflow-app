import "server-only";
import { emailEnv } from "@/lib/env";

/** Sends a plain-text email via the Resend HTTP API. Never throws; callers must not depend on delivery. */
export async function sendEmail(msg: { to: string; subject: string; text: string }): Promise<{ ok: boolean }> {
  const env = emailEnv();
  if (!env) {
    console.warn("email not configured; skipped:", msg.subject);
    return { ok: false };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env.from, to: msg.to, subject: msg.subject, text: msg.text }),
      signal: AbortSignal.timeout(5000), // never keep a visitor waiting on the email provider
    });
    if (!res.ok) {
      console.error("email send failed", res.status, await res.text().catch(() => ""));
      return { ok: false };
    }
    return { ok: true };
  } catch (err) {
    console.error("email send failed", err);
    return { ok: false };
  }
}
