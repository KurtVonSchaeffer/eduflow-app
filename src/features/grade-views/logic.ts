/** Pure helpers for phases, observation types and grade dashboards (no server imports). */
import { formatGrade, MAX_GRADE, MIN_GRADE } from "@/features/classes/grade";
import { INCIDENT_TYPES } from "@/features/incidents/schemas";

export type IncidentCategory = (typeof INCIDENT_TYPES)[number];

export type Phase = { id: string; name: string; minGrade: number; maxGrade: number; guidance: string };

export type ObservationType = {
  id: string;
  phaseId: string | null;
  label: string;
  category: IncidentCategory;
  position: number;
  active: boolean;
};

export const PHASE_NAME_MAX = 40;
export const GUIDANCE_MAX = 500;
export const TYPE_LABEL_MAX = 40;

export const CATEGORY_LABEL: Record<IncidentCategory, string> = {
  behavioural: "Behavioural",
  academic: "Academic",
  health: "Health",
  positive: "Positive observation",
  other: "Other",
};

/** The phase whose grade range contains `grade`; null when the grade is unknown or uncovered. */
export function phaseForGrade<P extends Pick<Phase, "minGrade" | "maxGrade">>(phases: P[], grade: number | null | undefined): P | null {
  if (grade === null || grade === undefined) return null;
  return phases.find((p) => grade >= p.minGrade && grade <= p.maxGrade) ?? null;
}

/** "Grade R–3", "Grade 7" (single grade). */
export function formatGradeRange(min: number, max: number): string {
  if (min === max) return formatGrade(min)!;
  return `${formatGrade(min)}–${max}`;
}

export function rangesOverlap(a: { minGrade: number; maxGrade: number }, b: { minGrade: number; maxGrade: number }): boolean {
  return a.minGrade <= b.maxGrade && b.minGrade <= a.maxGrade;
}

export type PhaseErrors = Record<string, string[]>;

/**
 * Checks edited phases; keys are `phases.<index>.<field>`. Names are required (≤ 40),
 * grades are 0 (Grade R) to 12, a phase may not end before it starts, ranges may not overlap,
 * and guidance is at most 500 characters.
 */
export function validatePhases(phases: Pick<Phase, "name" | "minGrade" | "maxGrade" | "guidance">[]): PhaseErrors {
  const errors: PhaseErrors = {};
  const add = (i: number, field: string, msg: string) => (errors[`phases.${i}.${field}`] ??= []).push(msg);
  const isGrade = (g: number) => Number.isInteger(g) && g >= MIN_GRADE && g <= MAX_GRADE;

  phases.forEach((p, i) => {
    const name = p.name.trim();
    if (!name) add(i, "name", "Give the phase a name.");
    else if (name.length > PHASE_NAME_MAX) add(i, "name", `Keep the name to ${PHASE_NAME_MAX} characters.`);
    if (!isGrade(p.minGrade) || !isGrade(p.maxGrade)) add(i, "minGrade", "Grades run from Grade R to Grade 12.");
    else if (p.minGrade > p.maxGrade) add(i, "maxGrade", "The last grade must not come before the first grade.");
    if (p.guidance.trim().length > GUIDANCE_MAX) add(i, "guidance", `Keep the guidance to ${GUIDANCE_MAX} characters.`);
  });

  const validRange = phases.map((_, i) => !errors[`phases.${i}.minGrade`] && !errors[`phases.${i}.maxGrade`]);
  phases.forEach((p, i) => {
    if (!validRange[i]) return;
    const clash = phases.findIndex((q, j) => j !== i && validRange[j] && rangesOverlap(p, q));
    if (clash !== -1) add(i, "minGrade", `Overlaps with ${phases[clash].name.trim() || "another phase"}.`);
  });
  return errors;
}

/**
 * Observation types a teacher may choose for a learner in `phaseId` (null = no phase):
 * active types for that phase or for all phases, in position order. `keepId` keeps an
 * entry's current type listed even if it has since been switched off.
 */
export function typesForPhase<T extends ObservationType>(types: T[], phaseId: string | null, keepId?: string | null): T[] {
  return types
    .filter((t) => (t.active || t.id === keepId) && (t.phaseId === null || t.phaseId === phaseId))
    .sort((a, b) => a.position - b.position || a.label.localeCompare(b.label));
}

export type TypeChoice = { value: string; label: string; category: IncidentCategory; observationTypeId: string | null };

/** What the incident form offers: the phase's observation types, or the five categories when there are none. */
export function typeChoices(types: ObservationType[], phaseId: string | null, keepId?: string | null): TypeChoice[] {
  const list = typesForPhase(types, phaseId, keepId);
  if (list.length === 0) {
    return INCIDENT_TYPES.map((c) => ({ value: c, label: CATEGORY_LABEL[c], category: c, observationTypeId: null }));
  }
  return list.map((t) => ({ value: t.id, label: t.label, category: t.category, observationTypeId: t.id }));
}

/** Ids in their new order after moving `id` one place up or down (unchanged at the ends). */
export function moveInOrder(ids: string[], id: string, direction: "up" | "down"): string[] {
  const i = ids.indexOf(id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i === -1 || j < 0 || j >= ids.length) return ids;
  const next = [...ids];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

const SAST_OFFSET_MS = 2 * 3_600_000; // Africa/Johannesburg is UTC+2 all year.

/** Monday 00:00 in South Africa for the week containing `now`, as an ISO instant. */
export function startOfSchoolWeek(now: Date): string {
  const local = new Date(now.getTime() + SAST_OFFSET_MS);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  const monday = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - daysSinceMonday);
  return new Date(monday - SAST_OFFSET_MS).toISOString();
}

export type GradeSummary = {
  grade: number;
  classCount: number;
  learnerCount: number;
  awaitingReview: number;
  approvedThisWeek: number;
  heads: string[];
};

export type PhaseGroup<P> = { phase: P | null; grades: GradeSummary[] };

/**
 * The admin grades overview: one summary per grade that has classes, grouped by phase in grade
 * order. Grades no phase covers go in a final group with `phase: null`. Classes without a grade
 * are counted separately so the page can point at them.
 */
export function summariseGrades<P extends Pick<Phase, "minGrade" | "maxGrade">>(input: {
  phases: P[];
  classes: { id: string; grade: number | null; learnerCount: number }[];
  awaitingClassIds: string[];
  approvedClassIds: string[];
  heads: { grade: number; fullName: string }[];
}): { groups: PhaseGroup<P>[]; ungradedClasses: number } {
  const byGrade = new Map<number, GradeSummary>();
  const gradeOfClass = new Map<string, number>();
  let ungradedClasses = 0;
  for (const c of input.classes) {
    if (c.grade === null) {
      ungradedClasses++;
      continue;
    }
    gradeOfClass.set(c.id, c.grade);
    const s = byGrade.get(c.grade) ?? { grade: c.grade, classCount: 0, learnerCount: 0, awaitingReview: 0, approvedThisWeek: 0, heads: [] };
    s.classCount++;
    s.learnerCount += c.learnerCount;
    byGrade.set(c.grade, s);
  }
  const bump = (ids: string[], key: "awaitingReview" | "approvedThisWeek") => {
    for (const id of ids) {
      const g = gradeOfClass.get(id);
      if (g !== undefined) byGrade.get(g)![key]++;
    }
  };
  bump(input.awaitingClassIds, "awaitingReview");
  bump(input.approvedClassIds, "approvedThisWeek");
  for (const h of input.heads) byGrade.get(h.grade)?.heads.push(h.fullName);

  const groups: PhaseGroup<P>[] = [];
  const uncovered: GradeSummary[] = [];
  for (const s of [...byGrade.values()].sort((a, b) => a.grade - b.grade)) {
    const phase = phaseForGrade(input.phases, s.grade);
    if (!phase) {
      uncovered.push(s);
      continue;
    }
    const group = groups.find((g) => g.phase === phase);
    if (group) group.grades.push(s);
    else groups.push({ phase, grades: [s] });
  }
  if (uncovered.length > 0) groups.push({ phase: null, grades: uncovered });
  return { groups, ungradedClasses };
}
