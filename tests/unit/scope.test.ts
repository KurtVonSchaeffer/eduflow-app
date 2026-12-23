import { describe, expect, it } from "vitest";
import { parseUserScope } from "@/features/grades/scope";

describe("parseUserScope", () => {
  it("maps the user_scope payload", () => {
    expect(
      parseUserScope({
        role: "teacher",
        school_id: "school-1",
        academic_year_id: "year-1",
        school_wide: false,
        class_ids: ["c1", "c2"],
        grade_ids: ["g5"],
        grades: [5, 10],
        subject_ids: ["math"],
      }),
    ).toEqual({
      role: "teacher",
      schoolId: "school-1",
      academicYearId: "year-1",
      schoolWide: false,
      classIds: ["c1", "c2"],
      gradeIds: ["g5"],
      grades: [5, 10],
      subjectIds: ["math"],
    });
  });

  it("treats missing arrays as empty and rejects a payload without a role", () => {
    expect(parseUserScope({ role: "admin", school_wide: true })).toMatchObject({
      role: "admin",
      classIds: [],
      grades: [],
      schoolWide: true,
    });
    expect(parseUserScope(null)).toBeNull();
    expect(parseUserScope({})).toBeNull();
  });
});
