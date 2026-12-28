import { describe, expect, it } from "vitest";
import {
  attendanceEntry,
  countEntries,
  detentionEntry,
  incidentEntry,
  inOrder,
  messageEntry,
  parsePeriod,
  periodBounds,
  versionEntry,
} from "@/features/discipline/record";
import { detentionSchema, outcomeSchema } from "@/features/discipline/schemas";

const TODAY = "2026-10-15";

describe("detention forms", () => {
  it("accepts a day and a reason, and trims the reason", () => {
    expect(detentionSchema(TODAY).parse({ heldOn: "2026-10-16", reason: " Late again " })).toEqual({ heldOn: "2026-10-16", reason: "Late again" });
  });

  it.each([
    [{ heldOn: "", reason: "x" }, "heldOn"],
    [{ heldOn: "2026-02-31", reason: "x" }, "heldOn"],
    [{ heldOn: "2036-10-15", reason: "x" }, "heldOn"],
    [{ heldOn: TODAY, reason: "  " }, "reason"],
    [{ heldOn: TODAY, reason: "x".repeat(501) }, "reason"],
  ])("refuses %o", (input, field) => {
    const result = detentionSchema(TODAY).safeParse(input);
    expect(result.error?.issues.map((i) => i.path[0])).toEqual([field]);
  });

  it("needs a supervisor unless the detention was cancelled", () => {
    expect(outcomeSchema.safeParse({ outcome: "missed", supervisor: " ", note: "" }).error?.issues[0].path).toEqual(["supervisor"]);
    expect(outcomeSchema.parse({ outcome: "cancelled" })).toEqual({ outcome: "cancelled", supervisor: "", note: "" });
    expect(outcomeSchema.safeParse({ outcome: "escaped", supervisor: "x" }).success).toBe(false);
  });
});

describe("learner record", () => {
  const incident = {
    id: "i1",
    title: "Fight at break",
    type: "behavioural" as const,
    severity: "high" as const,
    description: "Two learners pushed each other.",
    status: "approved" as const,
    occurred_at: "2026-10-12T08:15:00Z",
    created_at: "2026-10-12T09:00:00Z",
    parent_summary: "There was a disagreement.",
    reviewed_at: "2026-10-12T12:00:00Z",
    reporter: { full_name: "Naledi Dlamini" },
    reviewer: { full_name: "Pieter Botha" },
    incident_reads: [{ read_at: "2026-10-12T16:30:00Z", profiles: { full_name: "Thandi Mokoena" } }],
  };

  it("covers this year so far unless a period is asked for", () => {
    expect(parsePeriod({}, TODAY)).toEqual({ from: "2026-01-01", to: TODAY });
    expect(parsePeriod({ from: "2026-03-01", to: "2026-04-30" }, TODAY)).toEqual({ from: "2026-03-01", to: "2026-04-30" });
    expect(parsePeriod({ from: "2026-04-30", to: "2026-03-01" }, TODAY)).toEqual({ from: "2026-03-01", to: "2026-04-30" });
    expect(parsePeriod({ from: "nonsense", to: ["2026-01-01"] }, TODAY)).toEqual({ from: "2026-01-01", to: TODAY });
  });

  it("runs from the first midnight to the end of the last day in South Africa", () => {
    expect(periodBounds({ from: "2026-10-01", to: "2026-10-31" })).toEqual({ start: "2026-10-01T00:00:00+02:00", end: "2026-11-01T00:00:00+02:00" });
  });

  it("says who reported an incident, who approved it and which parent read it", () => {
    const entry = incidentEntry(incident);
    expect(entry).toMatchObject({ kind: "Incident", date: "2026-10-12", time: "10:15", body: "Two learners pushed each other." });
    expect(entry.facts).toEqual([
      "Behavioural, high severity.",
      "Reported by Naledi Dlamini on 12 Oct 2026, 11:00.",
      "Approved by Pieter Botha on 12 Oct 2026, 14:00.",
      "Shared with parents: There was a disagreement.",
      "Read by Thandi Mokoena on 12 Oct 2026, 18:30.",
    ]);
  });

  it("does not claim a report was approved or read when it was not", () => {
    expect(incidentEntry({ ...incident, incident_reads: [] }).facts).toContain("No parent has opened it.");
    expect(incidentEntry({ ...incident, status: "submitted", reviewed_at: null, reviewer: null }).facts.at(-1)).toBe("Waiting for the school's review.");
    expect(incidentEntry({ ...incident, status: "rejected" }).facts.at(-1)).toBe("Sent back for changes by Pieter Botha on 12 Oct 2026, 14:00.");
    expect(incidentEntry({ ...incident, status: "withdrawn" }).facts.join(" ")).toContain("Withdrawn afterwards");
  });

  it("keeps what a report said before it was sent back, dated when that happened", () => {
    const entry = versionEntry({ ...incident, sent_back_at: "2026-10-12T22:30:00Z", sent_back_note: "Only what you saw.", profiles: { full_name: "Pieter Botha" } });
    expect(entry).toMatchObject({ kind: "Earlier wording", date: "2026-10-13", time: "00:30", body: "Two learners pushed each other." });
    expect(entry.facts[1]).toBe("This is what the report said when Pieter Botha sent it back with the note: Only what you saw.");
  });

  it("says when nobody recorded whether the learner came to detention", () => {
    const detention = {
      id: "d1", heldOn: "2026-10-14", reason: "Late", givenBy: "Naledi Dlamini", createdAt: "2026-10-12T09:00:00Z",
      outcome: null, supervisor: "", note: "", recordedBy: null, recordedAt: null,
    };
    expect(detentionEntry(detention)).toMatchObject({ title: "Not recorded yet whether the learner came", facts: ["Given by Naledi Dlamini on 12 Oct 2026, 11:00."] });
    const missed = detentionEntry({ ...detention, outcome: "missed", supervisor: "Mr K", note: "Went home", recordedBy: "Mr K", recordedAt: "2026-10-14T13:00:00Z" });
    expect(missed.title).toBe("Did not come");
    expect(missed.facts).toEqual([
      "Given by Naledi Dlamini on 12 Oct 2026, 11:00.", "Supervised by Mr K.", "Note: Went home", "Recorded by Mr K on 14 Oct 2026, 15:00.",
    ]);
  });

  it("puts everything in date order and counts it", () => {
    const message = messageEntry({ id: "m1", body: "Please call me", sender_name: "Naledi Dlamini", from_parent: false, created_at: "2026-10-12T07:00:00Z", parent: { full_name: "Thandi Mokoena" } });
    expect(message.title).toBe("From Naledi Dlamini to Thandi Mokoena (parent)");
    const entries = inOrder([
      incidentEntry(incident),
      message,
      attendanceEntry({ id: "a1", date: "2026-10-12", status: "late", note: "Bus" }),
      attendanceEntry({ id: "a2", date: "2026-10-01", status: "absent", note: null }),
    ]);
    expect(entries.map((e) => e.id)).toEqual(["a2", "a1", "m1", "i1"]);
    const written = (id: string, seconds: string) =>
      messageEntry({ id, body: "", sender_name: "", from_parent: true, created_at: `2026-10-12T08:15:${seconds}Z`, parent: null });
    expect(inOrder([written("answer", "50"), written("question", "10")]).map((e) => e.id)).toEqual(["question", "answer"]);
    expect(Object.fromEntries(countEntries(entries).map((c) => [c.label, c.count]))).toEqual({
      Incidents: 1, Detentions: 0, Messages: 1, "Days absent": 1, "Days late": 1, "Days excused": 0,
    });
  });
});
