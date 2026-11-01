import { describe, expect, it } from "vitest";
import {
  CONTACT_NOTES_MAX,
  contactSchema,
  HEALTH_TEXT_MAX,
  MEDICAL_NOTES_MAX,
  medicalSchema,
  NAME_MAX,
  parseContactForm,
  parseMedicalForm,
  PHONE_MAX,
  RELATIONSHIP_MAX,
  telHref,
} from "@/features/learner-care/schemas";

function form(fields: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

const contact = { name: "Ngozi Adeyemi", relationship: "Aunt", phone: "082 555 0101", priority: "1" };
const issue = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }, path: string) =>
  r.error?.issues.find((i) => i.path.join(".") === path)?.message;

describe("contactSchema", () => {
  it("trims, defaults optional fields and maps to column names", () => {
    const r = contactSchema.safeParse({ ...contact, name: "  Ngozi Adeyemi ", email: "", altPhone: "" });
    expect(r.success && r.data).toEqual({
      name: "Ngozi Adeyemi",
      relationship: "Aunt",
      phone: "082 555 0101",
      alt_phone: null,
      email: null,
      is_emergency: false,
      priority: 1,
      notes: "",
    });
  });

  it.each(["+27 82 555 0101", "(021) 555-0101", "0825550101", "+27 (0)82 555-0101"])("accepts the phone number %s", (phone) => {
    expect(contactSchema.safeParse({ ...contact, phone }).success).toBe(true);
  });

  it.each(["call me", "082 555 0101 ext 2", "+-()", "082.555.0101"])("rejects the phone number %s", (phone) => {
    expect(issue(contactSchema.safeParse({ ...contact, phone }), "phone")).toBe("Use digits, spaces, +, - or brackets only.");
  });

  it("requires a name, relationship and phone number", () => {
    const r = contactSchema.safeParse({ name: " ", relationship: "", phone: "", priority: "1" });
    expect(issue(r, "name")).toBe("Enter a name.");
    expect(issue(r, "relationship")).toMatch(/related/);
    expect(issue(r, "phone")).toBe("Enter a phone number.");
  });

  it("enforces the database length limits", () => {
    expect(contactSchema.safeParse({ ...contact, name: "x".repeat(NAME_MAX) }).success).toBe(true);
    expect(contactSchema.safeParse({ ...contact, name: "x".repeat(NAME_MAX + 1) }).success).toBe(false);
    expect(contactSchema.safeParse({ ...contact, relationship: "x".repeat(RELATIONSHIP_MAX + 1) }).success).toBe(false);
    expect(contactSchema.safeParse({ ...contact, phone: "1".repeat(PHONE_MAX + 1) }).success).toBe(false);
    expect(contactSchema.safeParse({ ...contact, notes: "x".repeat(CONTACT_NOTES_MAX + 1) }).success).toBe(false);
  });

  it("keeps email optional but checks it when given, and lower-cases it", () => {
    expect(issue(contactSchema.safeParse({ ...contact, email: "not-an-email" }), "email")).toMatch(/valid email/);
    const r = contactSchema.safeParse({ ...contact, email: " Ngozi@Example.CO.ZA " });
    expect(r.success && r.data.email).toBe("ngozi@example.co.za");
  });

  it("checks the other phone number only when given", () => {
    expect(issue(contactSchema.safeParse({ ...contact, altPhone: "abc" }), "altPhone")).toBe("Use digits, spaces, +, - or brackets only.");
    const r = contactSchema.safeParse({ ...contact, altPhone: " 021 555 0101 " });
    expect(r.success && r.data.alt_phone).toBe("021 555 0101");
  });

  it("only allows call order 1 to 6", () => {
    expect(contactSchema.safeParse({ ...contact, priority: "6" }).success).toBe(true);
    expect(contactSchema.safeParse({ ...contact, priority: "7" }).success).toBe(false);
    expect(contactSchema.safeParse({ ...contact, priority: "0" }).success).toBe(false);
  });

  it("reads the form, including the emergency checkbox", () => {
    const r = parseContactForm(form({ ...contact, isEmergency: "on", notes: "Call after 14:00.\r\nWorks shifts." }));
    expect(r.success && [r.data.is_emergency, r.data.notes]).toEqual([true, "Call after 14:00.\nWorks shifts."]);
    const unticked = parseContactForm(form(contact));
    expect(unticked.success && unticked.data.is_emergency).toBe(false);
  });
});

describe("medicalSchema", () => {
  it("accepts an empty form (nothing recorded)", () => {
    const r = parseMedicalForm(form({}));
    expect(r.success && r.data).toEqual({ allergies: "", conditions: "", medication: "", doctor_name: "", doctor_phone: "", notes: "" });
  });

  it("trims text and normalises line breaks", () => {
    const r = medicalSchema.safeParse({ allergies: "  Peanuts\r\nBee stings  ", doctor_phone: " 021 555 0199 " });
    expect(r.success && [r.data.allergies, r.data.doctor_phone]).toEqual(["Peanuts\nBee stings", "021 555 0199"]);
  });

  it("enforces the database length limits", () => {
    expect(medicalSchema.safeParse({ allergies: "x".repeat(HEALTH_TEXT_MAX) }).success).toBe(true);
    expect(medicalSchema.safeParse({ allergies: "x".repeat(HEALTH_TEXT_MAX + 1) }).success).toBe(false);
    expect(medicalSchema.safeParse({ conditions: "x".repeat(HEALTH_TEXT_MAX + 1) }).success).toBe(false);
    expect(medicalSchema.safeParse({ medication: "x".repeat(HEALTH_TEXT_MAX + 1) }).success).toBe(false);
    expect(medicalSchema.safeParse({ notes: "x".repeat(MEDICAL_NOTES_MAX) }).success).toBe(true);
    expect(medicalSchema.safeParse({ notes: "x".repeat(MEDICAL_NOTES_MAX + 1) }).success).toBe(false);
  });

  it("checks the doctor's phone number only when given", () => {
    expect(medicalSchema.safeParse({ doctor_phone: "" }).success).toBe(true);
    expect(issue(medicalSchema.safeParse({ doctor_phone: "doctor" }), "doctor_phone")).toBe("Use digits, spaces, +, - or brackets only.");
  });
});

describe("telHref", () => {
  it("keeps a leading + and the digits", () => {
    expect(telHref("+27 (0)82 555-0101")).toBe("tel:+270825550101");
    expect(telHref("082 555 0101")).toBe("tel:0825550101");
  });
});
