import { describe, expect, it } from "vitest";
import { GRADE_OPTIONS, formatGrade, parseGrade } from "@/features/classes/grade";

describe("formatGrade", () => {
  it("shows 0 as Grade R and others as Grade N", () => {
    expect(formatGrade(0)).toBe("Grade R");
    expect(formatGrade(4)).toBe("Grade 4");
    expect(formatGrade(12)).toBe("Grade 12");
  });
  it("returns null when there is no grade", () => {
    expect(formatGrade(null)).toBeNull();
    expect(formatGrade(undefined)).toBeNull();
  });
});

describe("parseGrade", () => {
  it("treats blank as no grade", () => {
    expect(parseGrade("")).toEqual({ ok: true, grade: null });
    expect(parseGrade("  ")).toEqual({ ok: true, grade: null });
  });
  it("accepts R, 0-12 and a leading 'Grade'", () => {
    expect(parseGrade("R")).toEqual({ ok: true, grade: 0 });
    expect(parseGrade("r")).toEqual({ ok: true, grade: 0 });
    expect(parseGrade("0")).toEqual({ ok: true, grade: 0 });
    expect(parseGrade("7")).toEqual({ ok: true, grade: 7 });
    expect(parseGrade("07")).toEqual({ ok: true, grade: 7 });
    expect(parseGrade("Grade R")).toEqual({ ok: true, grade: 0 });
    expect(parseGrade("grade 12")).toEqual({ ok: true, grade: 12 });
  });
  it("rejects anything else", () => {
    for (const bad of ["13", "-1", "4.5", "four", "Grade", "R1", "100"]) {
      expect(parseGrade(bad).ok, bad).toBe(false);
    }
  });
});

describe("GRADE_OPTIONS", () => {
  it("lists Grade R to Grade 12 in order", () => {
    expect(GRADE_OPTIONS).toHaveLength(13);
    expect(GRADE_OPTIONS[0]).toEqual({ value: 0, label: "Grade R" });
    expect(GRADE_OPTIONS[12]).toEqual({ value: 12, label: "Grade 12" });
  });
});
