/** Class grades: 0 = Grade R, 1–12 = Grade 1–12 (classes.grade). */
export const MIN_GRADE = 0;
export const MAX_GRADE = 12;

export type GradeOption = { value: number; label: string };

/** A school grade row as returned by `list_school_grades` / the `grades` table. */
export type SchoolGrade = {
  ordinal: number;
  label: string;
  is_active?: boolean;
  isActive?: boolean;
};

/** "Grade R", "Grade 4"; null when the class has no grade. */
export function formatGrade(grade: number | null | undefined): string | null {
  if (grade === null || grade === undefined) return null;
  return grade === 0 ? "Grade R" : `Grade ${grade}`;
}

export const GRADE_OPTIONS: GradeOption[] = Array.from({ length: MAX_GRADE + 1 }, (_, g) => ({
  value: g,
  label: formatGrade(g)!,
}));

/**
 * Active school grades as select options. `keepOrdinal` stays in the list even when
 * that grade is inactive, so an existing class can keep its current grade.
 */
export function gradeOptionsFrom(grades: readonly SchoolGrade[], keepOrdinal?: number | null): GradeOption[] {
  const options = grades
    .filter((g) => {
      const active = g.isActive ?? g.is_active ?? true;
      return active || (keepOrdinal !== null && keepOrdinal !== undefined && g.ordinal === keepOrdinal);
    })
    .map((g) => ({ value: g.ordinal, label: g.label }))
    .sort((a, b) => a.value - b.value);
  return options.length > 0 ? options : GRADE_OPTIONS;
}

/** CAPS phase code for a grade ordinal, matching the national `phases` ranges. */
export function capsPhaseCodeForGrade(grade: number | null | undefined): "foundation" | "intermediate" | "senior" | "fet" | null {
  if (grade === null || grade === undefined) return null;
  if (grade >= 0 && grade <= 3) return "foundation";
  if (grade >= 4 && grade <= 6) return "intermediate";
  if (grade >= 7 && grade <= 9) return "senior";
  if (grade >= 10 && grade <= 12) return "fet";
  return null;
}

/** Parses "R", "0"–"12" or "Grade 4" (any case). Blank means no grade. */
export function parseGrade(input: string): { ok: true; grade: number | null } | { ok: false } {
  const v = input.trim();
  if (v === "") return { ok: true, grade: null };
  const m = /^(?:grade\s*)?(r|\d{1,2})$/i.exec(v);
  if (!m) return { ok: false };
  const grade = m[1].toLowerCase() === "r" ? 0 : Number(m[1]);
  return grade >= MIN_GRADE && grade <= MAX_GRADE ? { ok: true, grade } : { ok: false };
}
