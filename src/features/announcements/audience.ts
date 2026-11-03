import { formatGrade } from "@/features/classes/grade";
import type { Audience } from "./schemas";

/** "Whole school", "Grade R", "Grade 4B" — who an announcement is for. */
export function audienceLabel(a: { audience: Audience; grade: number | null; className: string | null }): string {
  if (a.audience === "grade") return formatGrade(a.grade) ?? "One grade";
  if (a.audience === "class") return a.className ?? "One class";
  return "Whole school";
}

/** Distinct grades of the school's classes, lowest first (Grade R = 0). */
export function gradesInUse(classes: readonly { grade: number | null }[]): number[] {
  return [...new Set(classes.map((c) => c.grade).filter((g): g is number => g !== null))].sort((a, b) => a - b);
}
