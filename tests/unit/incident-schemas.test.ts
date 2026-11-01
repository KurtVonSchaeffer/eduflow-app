import { describe, expect, it } from "vitest";
import { incidentSchema } from "@/features/incidents/schemas";

const valid = {
  studentId: "00000000-0000-4000-8000-000000000021",
  type: "behavioural",
  severity: "low",
  title: "Pushed in line",
  description: "Pushed a classmate while lining up for assembly.",
  occurredAt: new Date(Date.now() - 3_600_000).toISOString(),
};

describe("incidentSchema", () => {
  it("accepts a valid incident", () => {
    expect(incidentSchema.safeParse(valid).success).toBe(true);
  });
  it("rejects future occurredAt", () => {
    const later = new Date(Date.now() + 10 * 60_000).toISOString();
    expect(incidentSchema.safeParse({ ...valid, occurredAt: later }).success).toBe(false);
  });
  it("rejects occurredAt older than a year", () => {
    const old = new Date(Date.now() - 400 * 86_400_000).toISOString();
    expect(incidentSchema.safeParse({ ...valid, occurredAt: old }).success).toBe(false);
  });
  it("rejects short description", () => {
    expect(incidentSchema.safeParse({ ...valid, description: "Too short" }).success).toBe(false);
  });
  it("rejects unknown type", () => {
    expect(incidentSchema.safeParse({ ...valid, type: "gossip" }).success).toBe(false);
  });
});

describe("incidentSchema observationTypeId", () => {
  it("treats a missing or blank observation type as none", () => {
    expect(incidentSchema.parse(valid).observationTypeId).toBeNull();
    expect(incidentSchema.parse({ ...valid, observationTypeId: "" }).observationTypeId).toBeNull();
  });
  it("keeps a valid id and rejects anything else", () => {
    const id = "00000000-0000-4000-8000-000000000099";
    expect(incidentSchema.parse({ ...valid, observationTypeId: id }).observationTypeId).toBe(id);
    expect(incidentSchema.safeParse({ ...valid, observationTypeId: "not-an-id" }).success).toBe(false);
  });
});
