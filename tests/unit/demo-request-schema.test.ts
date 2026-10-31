import { describe, expect, it } from "vitest";
import { demoRequestSchema, isHoneypotFilled, LEARNER_BAND_LABEL, LEARNER_BANDS } from "@/features/demo-requests/schemas";

const valid = {
  fullName: "Thandi Mokoena",
  role: "Principal",
  schoolName: "Hillview Primary",
  email: "thandi@hillview.co.za",
  phone: "",
  learnerBand: "200_500",
  message: "",
  consent: "on",
};

describe("demoRequestSchema", () => {
  it("accepts a complete request", () => {
    expect(demoRequestSchema.safeParse({ ...valid, phone: "+27 21 555 0100", message: "Grades R–7" }).success).toBe(true);
  });
  it("lowercases and trims email", () => {
    expect(demoRequestSchema.parse({ ...valid, email: "  Thandi@School.co.za " }).email).toBe("thandi@school.co.za");
  });
  it("requires consent", () => {
    const r = demoRequestSchema.safeParse({ ...valid, consent: undefined });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain("Please agree so we can contact you.");
  });
  it("rejects unknown learner band", () => {
    expect(demoRequestSchema.safeParse({ ...valid, learnerBand: "lots" }).success).toBe(false);
  });
  it("rejects message over 2000 chars", () => {
    expect(demoRequestSchema.safeParse({ ...valid, message: "x".repeat(2001) }).success).toBe(false);
  });
  it("rejects phone with letters", () => {
    expect(demoRequestSchema.safeParse({ ...valid, phone: "call me maybe" }).success).toBe(false);
  });
  it("blank optional fields become undefined", () => {
    const r = demoRequestSchema.parse(valid);
    expect(r.phone).toBeUndefined();
    expect(r.message).toBeUndefined();
  });
  it("has a label for every band", () => {
    expect(LEARNER_BANDS).toEqual(["under_200", "200_500", "500_1000", "over_1000"]);
    expect(LEARNER_BAND_LABEL["500_1000"]).toBe("500–1,000");
  });
});

describe("isHoneypotFilled", () => {
  it("detects a filled trap field only", () => {
    const filled = new FormData();
    filled.set("hp_field", "http://spam.example");
    expect(isHoneypotFilled(filled)).toBe(true);
    const empty = new FormData();
    empty.set("hp_field", "");
    expect(isHoneypotFilled(empty)).toBe(false);
    expect(isHoneypotFilled(new FormData())).toBe(false);
    const autofilled = new FormData();
    autofilled.set("website", "https://myschool.co.za"); // browser autofill of a real "website" field must not drop a lead
    expect(isHoneypotFilled(autofilled)).toBe(false);
  });
});
