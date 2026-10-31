/** Class grades: 0 = Grade R, 1–12 = Grade 1–12 (classes.grade). */
export const MIN_GRADE = 0;
export const MAX_GRADE = 12;

/** "Grade R", "Grade 4"; null when the class has no grade. */
export function formatGrade(grade: number | null | undefined): string | null {
  if (grade === null || grade === undefined) return null;
  return grade === 0 ? "Grade R" : `Grade ${grade}`;
}

export const GRADE_OPTIONS: { value: number; label: string }[] = Array.from({ length: MAX_GRADE + 1 }, (_, g) => ({
  value: g,
  label: formatGrade(g)!,
}));

/** Parses "R", "0"–"12" or "Grade 4" (any case). Blank means no grade. */
export function parseGrade(input: string): { ok: true; grade: number | null } | { ok: false } {
  const v = input.trim();
  if (v === "") return { ok: true, grade: null };
  const m = /^(?:grade\s*)?(r|\d{1,2})$/i.exec(v);
  if (!m) return { ok: false };
  const grade = m[1].toLowerCase() === "r" ? 0 : Number(m[1]);
  return grade >= MIN_GRADE && grade <= MAX_GRADE ? { ok: true, grade } : { ok: false };
}
