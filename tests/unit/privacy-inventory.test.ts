import { describe, expect, it } from "vitest";
import { flaggedLearnerFields, LEARNER_FIELD_INVENTORY } from "@/features/privacy/inventory";
import { PRIVACY_NOTICE_VERSION } from "@/features/privacy/notice";

describe("learner field inventory", () => {
  it("flags fields collected without a clear need", () => {
    const flagged = flaggedLearnerFields().map((f) => `${f.table}.${f.field}`);
    expect(flagged).toContain("students.date_of_birth");
    expect(flagged).toContain("student_contacts.notes");
  });

  it("records a need for identity and care fields", () => {
    for (const field of LEARNER_FIELD_INVENTORY.filter((f) => !f.flagged)) {
      expect(field.need, field.field).toBeTruthy();
    }
  });

  it("pins the privacy notice version used for consent", () => {
    expect(PRIVACY_NOTICE_VERSION).toBe("2026-12-23");
  });
});
