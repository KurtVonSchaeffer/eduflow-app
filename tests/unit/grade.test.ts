import { describe, expect, it } from "vitest";
import { GRADE_OPTIONS, capsPhaseCodeForGrade, formatGrade, gradeOptionsFrom, parseGrade } from "@/features/classes/grade";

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

describe("gradeOptionsFrom", () => {
  const grades = [
    { ordinal: 0, label: "Grade R", is_active: true },
    { ordinal: 5, label: "Grade 5", is_active: true },
    { ordinal: 8, label: "Grade 8", is_active: false },
    { ordinal: 10, label: "Grade 10", is_active: false },
  ];
  it("hides inactive grades", () => {
    expect(gradeOptionsFrom(grades)).toEqual([
      { value: 0, label: "Grade R" },
      { value: 5, label: "Grade 5" },
    ]);
  });
  it("keeps the class's current grade even when it is inactive", () => {
    expect(gradeOptionsFrom(grades, 10)).toEqual([
      { value: 0, label: "Grade R" },
      { value: 5, label: "Grade 5" },
      { value: 10, label: "Grade 10" },
    ]);
  });
  it("falls back to Grade R–12 when the school has no grade rows", () => {
    expect(gradeOptionsFrom([])).toEqual(GRADE_OPTIONS);
  });
});

describe("capsPhaseCodeForGrade", () => {
  it("maps Grade R–12 onto the four CAPS phases", () => {
    expect(capsPhaseCodeForGrade(0)).toBe("foundation");
    expect(capsPhaseCodeForGrade(3)).toBe("foundation");
    expect(capsPhaseCodeForGrade(4)).toBe("intermediate");
    expect(capsPhaseCodeForGrade(6)).toBe("intermediate");
    expect(capsPhaseCodeForGrade(7)).toBe("senior");
    expect(capsPhaseCodeForGrade(9)).toBe("senior");
    expect(capsPhaseCodeForGrade(10)).toBe("fet");
    expect(capsPhaseCodeForGrade(12)).toBe("fet");
  });
  it("returns null without a grade or outside R–12", () => {
    expect(capsPhaseCodeForGrade(null)).toBeNull();
    expect(capsPhaseCodeForGrade(13)).toBeNull();
  });
});
