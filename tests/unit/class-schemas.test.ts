import { describe, expect, it } from "vitest";
import { classSchema } from "@/features/classes/schemas";

describe("classSchema", () => {
  it("accepts consecutive academic years", () => {
    expect(classSchema.safeParse({ name: "Grade 5A", academicYear: "2026-2027" }).success).toBe(true);
  });
  it("rejects non-consecutive or malformed years", () => {
    expect(classSchema.safeParse({ name: "Grade 5A", academicYear: "2026-2028" }).success).toBe(false);
    expect(classSchema.safeParse({ name: "Grade 5A", academicYear: "26-27" }).success).toBe(false);
  });
  it("rejects a blank name and treats blank homeroom as none", () => {
    expect(classSchema.safeParse({ name: " ", academicYear: "2026-2027" }).success).toBe(false);
    expect(classSchema.parse({ name: "5A", academicYear: "2026-2027", homeroomTeacherId: "" }).homeroomTeacherId).toBeUndefined();
  });
});

describe("classSchema grade", () => {
  const base = { name: "Grade 4B", academicYear: "2026-2027" };
  it("is optional", () => {
    expect(classSchema.parse({ ...base, grade: "" }).grade).toBeUndefined();
    expect(classSchema.parse({ ...base, grade: null }).grade).toBeUndefined();
    expect(classSchema.parse(base).grade).toBeUndefined();
  });
  it("accepts 0 (Grade R) to 12", () => {
    expect(classSchema.parse({ ...base, grade: "0" }).grade).toBe(0);
    expect(classSchema.parse({ ...base, grade: "12" }).grade).toBe(12);
  });
  it("rejects out-of-range or non-numeric grades", () => {
    expect(classSchema.safeParse({ ...base, grade: "13" }).success).toBe(false);
    expect(classSchema.safeParse({ ...base, grade: "-1" }).success).toBe(false);
    expect(classSchema.safeParse({ ...base, grade: "abc" }).success).toBe(false);
    expect(classSchema.safeParse({ ...base, grade: "4.5" }).success).toBe(false);
  });
});
