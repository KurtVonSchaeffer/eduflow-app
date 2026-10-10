import { z } from "zod";
import { isPlausibleLinkCode } from "@/lib/link-code";

export const signInSchema = z.object({
  email: z.string().trim().min(1, "Enter your email.").email("Enter a valid email."),
  password: z.string().min(1, "Enter your password."),
});

export const forgotSchema = z.object({
  email: z.string().trim().email("Enter a valid email."),
});

export const setPasswordSchema = z
  .object({
    password: z.string().min(10, "Use at least 10 characters."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "Passwords do not match." });

/** Open-redirect guard: only same-origin absolute paths. */
export function safeNext(next: unknown): string | null {
  if (typeof next !== "string") return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

const linkCode = z
  .string()
  .trim()
  .refine(isPlausibleLinkCode, "Enter the link code from your school letter.");

export const signUpParentSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(100, "Name is too long."),
  email: z.string().trim().email("Enter a valid email."),
  password: z.string().min(10, "Use at least 10 characters."),
  code: linkCode,
});

export const addChildSchema = z.object({ code: linkCode });
