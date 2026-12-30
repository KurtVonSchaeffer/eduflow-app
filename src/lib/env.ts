import { z } from "zod";

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: z.string().url(),
});

const serverSchema = publicSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  LINK_CODE_PEPPER: z.string().min(32),
});

function parse<T extends z.ZodType>(schema: T, source: Record<string, unknown>): z.infer<T> {
  const result = schema.safeParse(source);
  if (!result.success) {
    const names = [...new Set(result.error.issues.map((i) => String(i.path[0])))];
    throw new Error(`Invalid environment: ${names.join(", ")}`);
  }
  return result.data;
}

export function publicEnv() {
  // Literal property access so Next can inline NEXT_PUBLIC_* in client bundles.
  return parse(publicSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  });
}

export function serverEnv() {
  return parse(serverSchema, {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    LINK_CODE_PEPPER: process.env.LINK_CODE_PEPPER,
  });
}

/** Optional email settings; null when not configured (local, CI). */
export function emailEnv(): { apiKey: string; to: string; from: string } | null {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.DEMO_NOTIFY_EMAIL;
  const from = process.env.EMAIL_FROM;
  return apiKey && to && from ? { apiKey, to, from } : null;
}

/** SMTP settings for parent email alerts; null when SMTP_URL or MAIL_FROM is unset (local development). */
export function mailEnv(): { smtpUrl: string; from: string } | null {
  const smtpUrl = process.env.SMTP_URL;
  const from = process.env.MAIL_FROM;
  return smtpUrl && from ? { smtpUrl, from } : null;
}

/** Keys for phone notifications; null (notifications off) unless both are set. */
export function pushEnv(): { publicKey: string; privateKey: string } | null {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  return publicKey && privateKey ? { publicKey, privateKey } : null;
}

const CRM_KEY_MIN_LENGTH = 32;

/** The key the CRM sends to /api/crm; null (API off) when unset or too short to be safe. */
export function crmApiKey(): string | null {
  const key = process.env.CRM_API_KEY ?? "";
  return key.length >= CRM_KEY_MIN_LENGTH ? key : null;
}

/** Public contact address shown in the site footer; null hides it. */
export function contactEmail(): string | null {
  return process.env.NEXT_PUBLIC_CONTACT_EMAIL || null;
}
