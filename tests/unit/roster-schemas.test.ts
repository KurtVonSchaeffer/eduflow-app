import { describe, expect, it } from "vitest";
import { studentSchema } from "@/features/roster/schemas";
import { escapeIlike } from "@/features/roster/search";

const base = { firstName: "Ama", lastName: "Mensah", admissionNumber: "sja-101" };

describe("studentSchema", () => {
  it("trims and uppercases admission number", () => {
    const r = studentSchema.parse({ ...base, admissionNumber: "  sja-101 " });
    expect(r.admissionNumber).toBe("SJA-101");
  });

  it("rejects future date of birth", () => {
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
    expect(studentSchema.safeParse({ ...base, dateOfBirth: tomorrow }).success).toBe(false);
    expect(studentSchema.safeParse({ ...base, dateOfBirth: "2018-03-04" }).success).toBe(true);
  });

  it("rejects empty last name", () => {
    expect(studentSchema.safeParse({ ...base, lastName: "   " }).success).toBe(false);
  });

  it("treats blank optional fields as absent", () => {
    const r = studentSchema.parse({ ...base, dateOfBirth: "", classId: "" });
    expect(r.dateOfBirth).toBeUndefined();
    expect(r.classId).toBeUndefined();
  });

  it("treats a missing date of birth as absent", () => {
    const r = studentSchema.parse({ ...base, dateOfBirth: null });
    expect(r.dateOfBirth).toBeUndefined();
  });
});

describe("escapeIlike", () => {
  it("escapes LIKE wildcards and the escape character", () => {
    expect(escapeIlike("50%_off,(x)")).toBe("50\\%\\_off,(x)");
    expect(escapeIlike("a\\b")).toBe("a\\\\b");
  });
});
