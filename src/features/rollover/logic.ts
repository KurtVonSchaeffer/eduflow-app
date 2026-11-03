/**
 * Year-end rollover: pure helpers shared by the wizard (client) and the confirm action (server).
 * The database function rollover_year(payload) checks every rule again.
 */
import { MAX_GRADE, MIN_GRADE, formatGrade } from "@/features/classes/grade";

export const MAX_CLASS_NAME = 60;
export const MAX_ROLLOVER_CLASSES = 500;

/** A class that can be rolled over (active, from an earlier year). */
export type RolloverClass = { id: string; name: string; grade: number | null; academicYear: string | null; learnerCount: number };

/** What the admin chose for one old class. */
export type RolloverTarget =
  | { classId: string; leaving: true }
  | { classId: string; leaving: false; name: string; grade: number | null };

export type RolloverPayload = {
  academic_year: string;
  classes: ({ class_id: string; leaving: true } | { class_id: string; move_to: { name: string; grade: number | null } })[];
};

export type RolloverSummary = { newClasses: string[]; reusedClasses: string[]; learnersMoving: number; learnersLeaving: number; classesArchived: number };

const YEAR = /^(\d{4})-(\d{4})$/;

/** "2027-2028": four digits, a dash, the next year. */
export function isValidAcademicYear(value: string): boolean {
  const m = YEAR.exec(value.trim());
  return !!m && Number(m[2]) === Number(m[1]) + 1;
}

/**
 * The year after the latest valid academic year (e.g. "2026-2027" → "2027-2028").
 * With no valid year yet, the year that starts next calendar year.
 */
export function nextAcademicYear(years: (string | null)[], today = new Date()): string {
  const starts = years.flatMap((y) => (y && isValidAcademicYear(y) ? [Number(y.trim().slice(0, 4))] : []));
  const start = starts.length ? Math.max(...starts) + 1 : today.getFullYear() + 1;
  return `${start}-${start + 1}`;
}

// "Grade 5A", "grade R", "Gr. 4": a grade word followed by R or a number.
const GRADE_WORD = /\b(grade|gr\.?)(\s*)(r(?![a-z])|\d{1,2}(?![0-9]))/i;
// A standalone number such as "5A" or "Class 5 Blue".
const NUMBER = /(?<![0-9])(\d{1,2})(?![0-9])/;

function tokenToGrade(token: string): number | null {
  const g = token.toLowerCase() === "r" ? 0 : Number(token);
  return g >= MIN_GRADE && g <= MAX_GRADE ? g : null;
}

/** The grade a class name implies ("Grade R" → 0, "5A" → 5), or null. */
export function gradeFromName(name: string): number | null {
  const word = GRADE_WORD.exec(name);
  if (word) return tokenToGrade(word[3]);
  const num = NUMBER.exec(name);
  return num ? tokenToGrade(num[1]) : null;
}

/**
 * The suggested target for an old class: grade + 1 with the grade number in the name replaced
 * ("Grade 5A" → "Grade 6A", "Grade R" → "Grade 1"). Grade 12 leaves school.
 * A name without a grade token is kept as it is (the admin can edit it).
 */
export function suggestTarget(cls: Pick<RolloverClass, "id" | "name" | "grade">): RolloverTarget {
  const grade = cls.grade ?? gradeFromName(cls.name);
  if (grade === MAX_GRADE) return { classId: cls.id, leaving: true };
  if (grade === null) return { classId: cls.id, leaving: false, name: cls.name.trim(), grade: null };
  const next = grade + 1;
  const name = cls.name.trim();
  const word = GRADE_WORD.exec(name);
  let nextName = name;
  if (word && tokenToGrade(word[3]) === grade) {
    nextName = name.slice(0, word.index) + word[1] + (word[2] || " ") + String(next) + name.slice(word.index + word[0].length);
  } else {
    const num = NUMBER.exec(name);
    if (num && Number(num[1]) === grade) nextName = name.slice(0, num.index) + String(next) + name.slice(num.index + num[0].length);
  }
  return { classId: cls.id, leaving: false, name: nextName.slice(0, MAX_CLASS_NAME), grade: next };
}

const key = (name: string) => name.trim().toLowerCase();

/**
 * Checks the new year and every target, and builds the rollover_year payload.
 * Errors are keyed by class id ("" for the whole form).
 */
export function buildRolloverPayload(
  academicYear: string,
  classes: RolloverClass[],
  targets: RolloverTarget[],
): { ok: true; payload: RolloverPayload } | { ok: false; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const year = academicYear.trim();
  if (!isValidAcademicYear(year)) errors[""] = "Enter the new year as two consecutive years, like 2027-2028.";
  if (targets.length === 0) errors[""] ??= "There are no classes to move on.";
  if (targets.length > MAX_ROLLOVER_CLASSES) errors[""] ??= `You can move up to ${MAX_ROLLOVER_CLASSES} classes at a time.`;

  const byId = new Map(classes.map((c) => [c.id, c]));
  const seen = new Set<string>();
  const gradeByName = new Map<string, { grade: number | null; name: string }>();
  for (const t of targets) {
    const cls = byId.get(t.classId);
    if (!cls || seen.has(t.classId)) {
      errors[""] ??= "The class list has changed. Reload the page and try again.";
      continue;
    }
    seen.add(t.classId);
    if (!errors[""] && cls.academicYear && cls.academicYear >= year) {
      errors[t.classId] = `${cls.name} is already in ${cls.academicYear}. Choose a later year.`;
      continue;
    }
    if (t.leaving) continue;
    const name = t.name.trim();
    if (!name) {
      errors[t.classId] = "Enter the new class name.";
      continue;
    }
    if (name.length > MAX_CLASS_NAME) {
      errors[t.classId] = "The class name is too long.";
      continue;
    }
    if (t.grade !== null && (!Number.isInteger(t.grade) || t.grade < MIN_GRADE || t.grade > MAX_GRADE)) {
      errors[t.classId] = "Choose a grade.";
      continue;
    }
    const prev = gradeByName.get(key(name));
    if (prev && prev.grade !== t.grade) {
      errors[t.classId] = `${prev.name} is also chosen as ${formatGrade(prev.grade) ?? "no grade"}. Use the same grade.`;
      continue;
    }
    if (!prev) gradeByName.set(key(name), { grade: t.grade, name });
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    payload: {
      academic_year: year,
      classes: targets.map((t) =>
        t.leaving ? { class_id: t.classId, leaving: true as const } : { class_id: t.classId, move_to: { name: t.name.trim(), grade: t.grade } },
      ),
    },
  };
}

/** Preview counts: new classes (first spelling of each name), learners moving and leaving, classes archived. */
export function summariseRollover(classes: RolloverClass[], targets: RolloverTarget[], existingInYear: string[]): RolloverSummary {
  const count = new Map(classes.map((c) => [c.id, c.learnerCount]));
  const existing = new Set(existingInYear.map(key));
  const newClasses = new Map<string, string>();
  const reused = new Map<string, string>();
  let learnersMoving = 0;
  let learnersLeaving = 0;
  for (const t of targets) {
    const n = count.get(t.classId) ?? 0;
    if (t.leaving) {
      learnersLeaving += n;
      continue;
    }
    learnersMoving += n;
    const k = key(t.name);
    if (!k) continue;
    const bucket = existing.has(k) ? reused : newClasses;
    if (!bucket.has(k)) bucket.set(k, t.name.trim());
  }
  return {
    newClasses: [...newClasses.values()],
    reusedClasses: [...reused.values()],
    learnersMoving,
    learnersLeaving,
    classesArchived: targets.length,
  };
}

/** Narrows untrusted input (a server action argument) to targets, or null when the shape is wrong. */
export function parseTargets(input: unknown): RolloverTarget[] | null {
  if (!Array.isArray(input) || input.length > MAX_ROLLOVER_CLASSES) return null;
  const out: RolloverTarget[] = [];
  for (const item of input) {
    if (typeof item !== "object" || item === null) return null;
    const t = item as Record<string, unknown>;
    if (typeof t.classId !== "string") return null;
    if (t.leaving === true) {
      out.push({ classId: t.classId, leaving: true });
      continue;
    }
    if (t.leaving !== false || typeof t.name !== "string") return null;
    if (t.grade !== null && typeof t.grade !== "number") return null;
    out.push({ classId: t.classId, leaving: false, name: t.name, grade: t.grade });
  }
  return out;
}
