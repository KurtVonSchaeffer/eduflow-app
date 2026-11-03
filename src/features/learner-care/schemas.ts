import { z } from "zod";

/** Limits match the check constraints in supabase/migrations/20261102000300_learner_care.sql. */
export const MAX_CONTACTS = 6;
export const NAME_MAX = 80;
export const RELATIONSHIP_MAX = 40;
export const PHONE_MAX = 30;
export const EMAIL_MAX = 254;
export const CONTACT_NOTES_MAX = 300;
export const HEALTH_TEXT_MAX = 500;
export const DOCTOR_NAME_MAX = 80;
export const MEDICAL_NOTES_MAX = 1000;

/** Lenient: digits, spaces, +, - and brackets, with at least one digit (e.g. "+27 (0)82 123-4567"). */
export const PHONE_PATTERN = /^[0-9+() -]*[0-9][0-9+() -]*$/;

const PHONE_MESSAGE = "Use digits, spaces, +, - or brackets only.";
/** Textareas submit CRLF; count and store plain LF line breaks. */
const normaliseNewlines = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n") : v);
const text = (v: unknown) => (v === null || v === undefined ? "" : v);

const optionalPhone = z.preprocess(
  text,
  z
    .string()
    .trim()
    .max(PHONE_MAX, `Keep the number to ${PHONE_MAX} characters or fewer.`)
    .refine((v) => v === "" || PHONE_PATTERN.test(v), PHONE_MESSAGE),
);

const longText = (max: number, label: string) =>
  z.preprocess((v) => normaliseNewlines(text(v)), z.string().trim().max(max, `Keep ${label} to ${max} characters or fewer.`));

export const contactSchema = z
  .object({
    name: z.preprocess(text, z.string().trim().min(1, "Enter a name.").max(NAME_MAX, `Keep the name to ${NAME_MAX} characters or fewer.`)),
    relationship: z.preprocess(
      text,
      z.string().trim().min(1, "Say how they are related, for example Mother or Neighbour.").max(RELATIONSHIP_MAX, `Keep this to ${RELATIONSHIP_MAX} characters or fewer.`),
    ),
    phone: z.preprocess(
      text,
      z.string().trim().min(1, "Enter a phone number.").max(PHONE_MAX, `Keep the number to ${PHONE_MAX} characters or fewer.`).regex(PHONE_PATTERN, PHONE_MESSAGE),
    ),
    altPhone: optionalPhone,
    email: z.preprocess(
      text,
      z
        .string()
        .trim()
        .max(EMAIL_MAX, "That email address is too long.")
        .refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address, or leave it blank."),
    ),
    isEmergency: z.boolean().default(false),
    priority: z.coerce.number("Choose the call order.").int("Choose the call order.").min(1, "Choose the call order.").max(MAX_CONTACTS, "Choose the call order."),
    notes: longText(CONTACT_NOTES_MAX, "notes"),
  })
  .transform((v) => ({
    name: v.name,
    relationship: v.relationship,
    phone: v.phone,
    alt_phone: v.altPhone === "" ? null : v.altPhone,
    email: v.email === "" ? null : v.email.toLowerCase(),
    is_emergency: v.isEmergency,
    priority: v.priority,
    notes: v.notes,
  }));

export type ContactInput = z.output<typeof contactSchema>;

export const medicalSchema = z.object({
  allergies: longText(HEALTH_TEXT_MAX, "allergies"),
  conditions: longText(HEALTH_TEXT_MAX, "conditions"),
  medication: longText(HEALTH_TEXT_MAX, "medication"),
  doctor_name: z.preprocess(text, z.string().trim().max(DOCTOR_NAME_MAX, `Keep the doctor's name to ${DOCTOR_NAME_MAX} characters or fewer.`)),
  doctor_phone: optionalPhone,
  notes: longText(MEDICAL_NOTES_MAX, "notes"),
});

export type MedicalInput = z.output<typeof medicalSchema>;

/** Reads the contact form (the checkbox sends "on" when ticked and nothing when not). */
export function parseContactForm(form: FormData) {
  return contactSchema.safeParse({
    name: form.get("name"),
    relationship: form.get("relationship"),
    phone: form.get("phone"),
    altPhone: form.get("altPhone"),
    email: form.get("email"),
    isEmergency: form.get("isEmergency") === "on",
    priority: form.get("priority"),
    notes: form.get("notes"),
  });
}

export function parseMedicalForm(form: FormData) {
  return medicalSchema.safeParse({
    allergies: form.get("allergies"),
    conditions: form.get("conditions"),
    medication: form.get("medication"),
    doctor_name: form.get("doctor_name"),
    doctor_phone: form.get("doctor_phone"),
    notes: form.get("notes"),
  });
}

/** `tel:` href for a lenient phone number: keep a leading + and the digits. */
export function telHref(phone: string): string {
  const trimmed = phone.trim();
  return `tel:${trimmed.startsWith("+") ? "+" : ""}${trimmed.replace(/\D/g, "")}`;
}
