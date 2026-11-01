import { describe, expect, it } from "vitest";
import {
  formatGradeRange,
  moveInOrder,
  phaseForGrade,
  rangesOverlap,
  startOfSchoolWeek,
  typeChoices,
  typesForPhase,
  validatePhases,
  type ObservationType,
  type Phase,
} from "@/features/grade-views/logic";

const PHASES: Phase[] = [
  { id: "f", name: "Foundation Phase", minGrade: 0, maxGrade: 3, guidance: "Short sentences." },
  { id: "i", name: "Intermediate Phase", minGrade: 4, maxGrade: 6, guidance: "" },
  { id: "s", name: "Senior Phase", minGrade: 7, maxGrade: 9, guidance: "" },
  { id: "t", name: "FET Phase", minGrade: 10, maxGrade: 12, guidance: "Be direct." },
];

describe("phaseForGrade", () => {
  it("finds the phase whose range contains the grade", () => {
    expect(phaseForGrade(PHASES, 0)?.id).toBe("f");
    expect(phaseForGrade(PHASES, 3)?.id).toBe("f");
    expect(phaseForGrade(PHASES, 4)?.id).toBe("i");
    expect(phaseForGrade(PHASES, 12)?.id).toBe("t");
  });
  it("returns null without a grade or when no phase covers it", () => {
    expect(phaseForGrade(PHASES, null)).toBeNull();
    expect(phaseForGrade(PHASES, undefined)).toBeNull();
    expect(phaseForGrade(PHASES.slice(0, 1), 8)).toBeNull();
  });
});

describe("formatGradeRange", () => {
  it("uses Grade R and an en dash", () => {
    expect(formatGradeRange(0, 3)).toBe("Grade R–3");
    expect(formatGradeRange(10, 12)).toBe("Grade 10–12");
    expect(formatGradeRange(7, 7)).toBe("Grade 7");
  });
});

describe("rangesOverlap and validatePhases", () => {
  it("detects shared grades only", () => {
    expect(rangesOverlap({ minGrade: 0, maxGrade: 3 }, { minGrade: 3, maxGrade: 6 })).toBe(true);
    expect(rangesOverlap({ minGrade: 0, maxGrade: 3 }, { minGrade: 4, maxGrade: 6 })).toBe(false);
  });
  it("accepts the default phases", () => {
    expect(validatePhases(PHASES)).toEqual({});
  });
  it("rejects overlapping ranges on both phases", () => {
    const errors = validatePhases([
      { ...PHASES[0], maxGrade: 4 },
      PHASES[1],
    ]);
    expect(errors["phases.0.minGrade"]).toEqual(["Overlaps with Intermediate Phase."]);
    expect(errors["phases.1.minGrade"]).toEqual(["Overlaps with Foundation Phase."]);
  });
  it("rejects grades outside 0–12, reversed ranges, blank or long names and long guidance", () => {
    const errors = validatePhases([
      { name: " ", minGrade: 0, maxGrade: 13, guidance: "" },
      { name: "x".repeat(41), minGrade: 5, maxGrade: 4, guidance: "y".repeat(501) },
    ]);
    expect(errors["phases.0.name"]).toBeDefined();
    expect(errors["phases.0.minGrade"]).toEqual(["Grades run from Grade R to Grade 12."]);
    expect(errors["phases.1.name"]).toBeDefined();
    expect(errors["phases.1.maxGrade"]).toBeDefined();
    expect(errors["phases.1.guidance"]).toBeDefined();
  });
  it("allows gaps between phases", () => {
    expect(validatePhases([PHASES[0], PHASES[3]])).toEqual({});
  });
});

const TYPES: ObservationType[] = [
  { id: "t2", phaseId: "f", label: "Listening in class", category: "behavioural", position: 2, active: true },
  { id: "t1", phaseId: "f", label: "Sharing and kindness", category: "positive", position: 1, active: true },
  { id: "t3", phaseId: "f", label: "Old type", category: "other", position: 3, active: false },
  { id: "t4", phaseId: "s", label: "Late for class", category: "behavioural", position: 1, active: true },
  { id: "t5", phaseId: null, label: "Something else", category: "other", position: 100, active: true },
];

describe("typesForPhase", () => {
  it("lists active types for the phase and for all phases, in position order", () => {
    expect(typesForPhase(TYPES, "f").map((t) => t.id)).toEqual(["t1", "t2", "t5"]);
    expect(typesForPhase(TYPES, "s").map((t) => t.id)).toEqual(["t4", "t5"]);
  });
  it("offers only all-phase types when the learner has no phase", () => {
    expect(typesForPhase(TYPES, null).map((t) => t.id)).toEqual(["t5"]);
  });
  it("keeps an entry's current type even when it is switched off", () => {
    expect(typesForPhase(TYPES, "f", "t3").map((t) => t.id)).toEqual(["t1", "t2", "t3", "t5"]);
  });
});

describe("typeChoices", () => {
  it("maps observation types to choices carrying their category", () => {
    expect(typeChoices(TYPES, "s")).toEqual([
      { value: "t4", label: "Late for class", category: "behavioural", observationTypeId: "t4" },
      { value: "t5", label: "Something else", category: "other", observationTypeId: "t5" },
    ]);
  });
  it("falls back to the five categories when the school has no types for the phase", () => {
    const choices = typeChoices([], "f");
    expect(choices.map((c) => c.value)).toEqual(["behavioural", "academic", "health", "positive", "other"]);
    expect(choices.every((c) => c.observationTypeId === null)).toBe(true);
    expect(typeChoices(TYPES.filter((t) => !t.active), "f").map((c) => c.value)).toHaveLength(5);
  });
});

describe("moveInOrder", () => {
  it("swaps with the neighbour and stops at the ends", () => {
    expect(moveInOrder(["a", "b", "c"], "b", "up")).toEqual(["b", "a", "c"]);
    expect(moveInOrder(["a", "b", "c"], "b", "down")).toEqual(["a", "c", "b"]);
    expect(moveInOrder(["a", "b", "c"], "a", "up")).toEqual(["a", "b", "c"]);
    expect(moveInOrder(["a", "b", "c"], "c", "down")).toEqual(["a", "b", "c"]);
    expect(moveInOrder(["a"], "x", "up")).toEqual(["a"]);
  });
});

describe("startOfSchoolWeek", () => {
  it("returns Monday 00:00 South African time", () => {
    // Wednesday 5 Nov 2026, 10:00 SAST
    expect(startOfSchoolWeek(new Date("2026-11-04T08:00:00Z"))).toBe("2026-11-01T22:00:00.000Z");
  });
  it("treats Sunday night as the end of the week and Monday 00:30 SAST as the new week", () => {
    expect(startOfSchoolWeek(new Date("2026-11-08T21:59:00Z"))).toBe("2026-11-01T22:00:00.000Z");
    expect(startOfSchoolWeek(new Date("2026-11-08T22:30:00Z"))).toBe("2026-11-08T22:00:00.000Z");
  });
});
