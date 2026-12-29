import { z } from "zod";
import { isPlausibleLinkCode } from "@/lib/link-code";

export const signInSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Enter your email.").email("Enter a valid email."),
  password: z.string().min(1, "Enter your password."),
});

export const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
});

export const setPasswordSchema = z
  .object({
    password: z.string().min(10, "Use at least 10 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match." });

export const SIGN_IN_UNAVAILABLE = "We couldn't sign you in right now. Please try again in a few minutes.";

/** Only wrong credentials blame the user; an outage or rate limit must not look like a bad password. */
export function signInErrorMessage(error: { code?: string }): string {
  return error.code === "invalid_credentials" ? "Incorrect email or password." : SIGN_IN_UNAVAILABLE;
}

/** The six digits from an authenticator app, which often shows them as "123 456". */
export const twoFactorSchema = z.object({
  code: z.preprocess((v) => (typeof v === "string" ? v.replace(/\s/g, "") : v), z.string().regex(/^\d{6}$/, "Enter the 6 digits from your app.")),
});

export const CAPTCHA_FAILED = "Please complete the security check and try again.";

/** The Turnstile token from a submitted form; undefined while CAPTCHA is switched off. */
export function captchaTokenFrom(form: FormData): string | undefined {
  const token = form.get("cf-turnstile-response");
  return typeof token === "string" && token ? token : undefined;
}

/** Open-redirect guard: only same-origin paths. Rejects control characters and backslashes
 *  (URL parsers strip/convert them, turning "/\t/evil.com" into "//evil.com"), including encoded forms. */
export function safeNext(next: unknown): string | null {
  if (typeof next !== "string" || !next.startsWith("/")) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(next);
  } catch {
    return null;
  }
  for (const candidate of [next, decoded]) {
    if (/[\u0000-\u001f\u007f\\]/.test(candidate) || candidate.startsWith("//")) return null;
  }
  const base = "http://same-origin.invalid";
  const url = new URL(next, base);
  if (url.origin !== base || url.pathname.startsWith("//")) return null;
  return url.pathname + url.search + url.hash;
}

const linkCode = z
  .string()
  .trim()
  .refine(isPlausibleLinkCode, "Enter the link code from your school letter.");

const acceptPrivacy = z.literal("on", "Please read and accept the privacy policy.");

export const signUpParentSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100, "Name is too long."),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  password: z.string().min(10, "Use at least 10 characters."),
  code: linkCode,
  acceptPrivacy,
  language: z.enum(["en", "af"]).catch("en"),
});

export const addChildSchema = z.object({ code: linkCode, acceptPrivacy });
