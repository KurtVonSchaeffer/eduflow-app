import { describe, expect, it } from "vitest";
import {
  buildRolloverPayload,
  gradeFromName,
  isValidAcademicYear,
  nextAcademicYear,
  parseTargets,
  suggestTarget,
  summariseRollover,
  type RolloverClass,
  type RolloverTarget,
} from "@/features/rollover/logic";

const cls = (id: string, name: string, grade: number | null, learnerCount = 0, academicYear: string | null = "2026-2027"): RolloverClass => ({
  id,
  name,
  grade,
  academicYear,
  learnerCount,
});

describe("isValidAcademicYear", () => {
  it("accepts two consecutive years", () => {
    expect(isValidAcademicYear("2027-2028")).toBe(true);
    expect(isValidAcademicYear(" 2027-2028 ")).toBe(true);
  });
  it("rejects other shapes", () => {
    expect(isValidAcademicYear("2027-2029")).toBe(false);
    expect(isValidAcademicYear("2027/2028")).toBe(false);
    expect(isValidAcademicYear("2027")).toBe(false);
    expect(isValidAcademicYear("")).toBe(false);
  });
});

describe("nextAcademicYear", () => {
  it("follows the latest valid year", () => {
    expect(nextAcademicYear(["2025-2026", "2026-2027", null, "Term 1"])).toBe("2027-2028");
  });
  it("falls back to next calendar year when no year is valid", () => {
    expect(nextAcademicYear([null, "2026"], new Date("2026-11-01T10:00:00Z"))).toBe("2027-2028");
    expect(nextAcademicYear([], new Date("2026-11-01T10:00:00Z"))).toBe("2027-2028");
  });
});

describe("gradeFromName", () => {
  it("reads Grade R, Grade N and a bare number", () => {
    expect(gradeFromName("Grade R")).toBe(0);
    expect(gradeFromName("grade 5A")).toBe(5);
    expect(gradeFromName("Gr. 7 Blue")).toBe(7);
    expect(gradeFromName("6B")).toBe(6);
  });
  it("returns null without a grade", () => {
    expect(gradeFromName("Blue class")).toBeNull();
    expect(gradeFromName("Grade Red")).toBeNull();
    expect(gradeFromName("Class of 2024")).toBeNull();
  });
});

describe("suggestTarget", () => {
  it("replaces the grade number and moves up one grade", () => {
    expect(suggestTarget({ id: "a", name: "Grade 5A", grade: 5 })).toEqual({ classId: "a", leaving: false, name: "Grade 6A", grade: 6 });
    expect(suggestTarget({ id: "b", name: "Grade 9", grade: 9 })).toEqual({ classId: "b", leaving: false, name: "Grade 10", grade: 10 });
    expect(suggestTarget({ id: "c", name: "5B", grade: 5 })).toEqual({ classId: "c", leaving: false, name: "6B", grade: 6 });
  });
  it("moves Grade R to Grade 1", () => {
    expect(suggestTarget({ id: "r", name: "Grade R", grade: 0 })).toEqual({ classId: "r", leaving: false, name: "Grade 1", grade: 1 });
    expect(suggestTarget({ id: "r2", name: "Grade RB", grade: 0 })).toEqual({ classId: "r2", leaving: false, name: "Grade RB", grade: 1 });
  });
  it("marks Grade 12 as leaving", () => {
    expect(suggestTarget({ id: "m", name: "Grade 12A", grade: 12 })).toEqual({ classId: "m", leaving: true });
    expect(suggestTarget({ id: "n", name: "Grade 12", grade: null })).toEqual({ classId: "n", leaving: true });
  });
  it("uses the name when the class has no grade", () => {
    expect(suggestTarget({ id: "d", name: "Grade 3C", grade: null })).toEqual({ classId: "d", leaving: false, name: "Grade 4C", grade: 4 });
  });
  it("keeps a name without a grade token", () => {
    expect(suggestTarget({ id: "e", name: "Blue class", grade: null })).toEqual({ classId: "e", leaving: false, name: "Blue class", grade: null });
    expect(suggestTarget({ id: "f", name: "Sunflowers", grade: 4 })).toEqual({ classId: "f", leaving: false, name: "Sunflowers", grade: 5 });
  });
  it("only replaces a number that matches the grade", () => {
    expect(suggestTarget({ id: "g", name: "Room 3", grade: 6 })).toEqual({ classId: "g", leaving: false, name: "Room 3", grade: 7 });
  });
});

describe("buildRolloverPayload", () => {
  const classes = [cls("a", "Grade 5A", 5, 7), cls("b", "Grade 5B", 5, 7), cls("c", "Grade 12A", 12, 3)];
  const targets: RolloverTarget[] = [
    { classId: "a", leaving: false, name: " Grade 6A ", grade: 6 },
    { classId: "b", leaving: false, name: "grade 6a", grade: 6 },
    { classId: "c", leaving: true },
  ];

  it("builds the payload with trimmed names", () => {
    expect(buildRolloverPayload("2027-2028", classes, targets)).toEqual({
      ok: true,
      payload: {
        academic_year: "2027-2028",
        classes: [
          { class_id: "a", move_to: { name: "Grade 6A", grade: 6 } },
          { class_id: "b", move_to: { name: "grade 6a", grade: 6 } },
          { class_id: "c", leaving: true },
        ],
      },
    });
  });
  it("rejects a bad year", () => {
    const r = buildRolloverPayload("2027-2029", classes, targets);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors[""]).toMatch(/consecutive/);
  });
  it("rejects a year that is not later than the class's year", () => {
    const r = buildRolloverPayload("2026-2027", classes, targets);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.a).toMatch(/already in 2026-2027/);
  });
  it("rejects a blank or long name and a bad grade", () => {
    const r = buildRolloverPayload("2027-2028", classes, [
      { classId: "a", leaving: false, name: "  ", grade: 6 },
      { classId: "b", leaving: false, name: "x".repeat(61), grade: 6 },
      { classId: "c", leaving: false, name: "Grade 13", grade: 13 },
    ]);
    expect(r).toEqual({
      ok: false,
      errors: { a: "Enter the new class name.", b: "The class name is too long.", c: "Choose a grade." },
    });
  });
  it("rejects classes merging into one name with different grades", () => {
    const r = buildRolloverPayload("2027-2028", classes, [
      { classId: "a", leaving: false, name: "Grade 6A", grade: 6 },
      { classId: "b", leaving: false, name: "GRADE 6A", grade: 7 },
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.b).toMatch(/Grade 6A is also chosen as Grade 6/);
  });
  it("rejects unknown or repeated classes and an empty list", () => {
    expect(buildRolloverPayload("2027-2028", classes, [{ classId: "zzz", leaving: true }]).ok).toBe(false);
    expect(buildRolloverPayload("2027-2028", classes, [{ classId: "c", leaving: true }, { classId: "c", leaving: true }]).ok).toBe(false);
    const empty = buildRolloverPayload("2027-2028", classes, []);
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.errors[""]).toMatch(/no classes/);
  });
  it("allows classes without a year", () => {
    expect(buildRolloverPayload("2027-2028", [cls("x", "Blue", null, 1, null)], [{ classId: "x", leaving: true }]).ok).toBe(true);
  });
});

describe("summariseRollover", () => {
  it("counts new classes once per name, learners moving and leaving, and classes archived", () => {
    const classes = [cls("a", "Grade 5A", 5, 7), cls("b", "Grade 5B", 5, 6), cls("c", "Grade 6A", 6, 5), cls("d", "Grade 12A", 12, 3)];
    const summary = summariseRollover(
      classes,
      [
        { classId: "a", leaving: false, name: "Grade 6A", grade: 6 },
        { classId: "b", leaving: false, name: "grade 6a ", grade: 6 },
        { classId: "c", leaving: false, name: "Grade 7A", grade: 7 },
        { classId: "d", leaving: true },
      ],
      ["GRADE 7A"],
    );
    expect(summary).toEqual({
      newClasses: ["Grade 6A"],
      reusedClasses: ["Grade 7A"],
      learnersMoving: 18,
      learnersLeaving: 3,
      classesArchived: 4,
    });
  });
});

describe("parseTargets", () => {
  it("accepts well-formed targets", () => {
    const input = [
      { classId: "a", leaving: true },
      { classId: "b", leaving: false, name: "Grade 6A", grade: 6 },
      { classId: "c", leaving: false, name: "Blue", grade: null },
    ];
    expect(parseTargets(input)).toEqual(input);
  });
  it("rejects anything else", () => {
    expect(parseTargets("nope")).toBeNull();
    expect(parseTargets([null])).toBeNull();
    expect(parseTargets([{ classId: 1, leaving: true }])).toBeNull();
    expect(parseTargets([{ classId: "a", leaving: false, name: 5, grade: 6 }])).toBeNull();
    expect(parseTargets([{ classId: "a", leaving: false, name: "x", grade: "6" }])).toBeNull();
    expect(parseTargets([{ classId: "a", name: "x", grade: 6 }])).toBeNull();
  });
});
