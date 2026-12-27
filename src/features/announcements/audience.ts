import { english, type Translator } from "@/lib/i18n";
import type { Audience } from "./schemas";

/** "Whole school", "Grade R", "Grade 4B" — who an announcement is for. */
export function audienceLabel(a: { audience: Audience; grade: number | null; className: string | null }, t: Translator = english): string {
  if (a.audience === "grade") return a.grade === null ? t("One grade") : a.grade === 0 ? t("Grade R") : t("Grade {grade}", { grade: a.grade });
  if (a.audience === "class") return a.className ?? t("One class");
  return t("Whole school");
}

/** Distinct grades of the school's classes, lowest first (Grade R = 0). */
export function gradesInUse(classes: readonly { grade: number | null }[]): number[] {
  return [...new Set(classes.map((c) => c.grade).filter((g): g is number => g !== null))].sort((a, b) => a - b);
}
