import type { Label } from "@/lib/i18n";

export const TERMS = [1, 2, 3, 4] as const;
export type Term = (typeof TERMS)[number];

export const SUBJECT_MAX = 60;
export const ASSESSMENT_TITLE_MAX = 120;
export const OUT_OF_MAX = 1000;
export const COMMENT_MAX = 600;
/** A mark as typed; a comma works as the decimal point. */
export const MARK_PATTERN = /^\d{1,4}([.,]\d)?$/;
export const MARK_ERROR = "Marks are numbers, with at most one decimal.";

export type SubjectResult = { subject: string; percent: number };

/** The term from `?term=`, or `fallback` when it is missing or not a term. */
export function termFrom(raw: string | string[] | undefined, fallback: Term): Term {
  return TERMS.find((t) => String(t) === raw) ?? fallback;
}

/** Roughly which school term a date falls in (South African public schools: about three months each). */
export function termOf(date: string): Term {
  return TERMS[Math.floor((Number(date.slice(5, 7)) - 1) / 3)];
}

const LEVELS = [
  { from: 80, level: 7, label: "Outstanding" },
  { from: 70, level: 6, label: "Meritorious" },
  { from: 60, level: 5, label: "Substantial" },
  { from: 50, level: 4, label: "Adequate" },
  { from: 40, level: 3, label: "Moderate" },
  { from: 30, level: 2, label: "Elementary" },
  { from: 0, level: 1, label: "Not achieved" },
] as const;

/** The national curriculum's seven achievement levels. */
export function achievementLevel(percent: number): { level: number; label: Label } {
  const { level, label } = LEVELS.find((l) => percent >= l.from) ?? LEVELS[LEVELS.length - 1];
  return { level, label };
}

/** "Maths 70%, English 64%" */
export function subjectSummary(subjects: readonly SubjectResult[]): string {
  return subjects.map((s) => `${s.subject} ${s.percent}%`).join(", ");
}
