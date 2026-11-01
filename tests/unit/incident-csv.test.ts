import { describe, expect, it } from "vitest";
import {
  csvCell,
  EXPORT_HEADER,
  exportFilename,
  incidentExportRow,
  incidentsToCsv,
  sastDateTime,
  toCsv,
  type ExportIncident,
} from "@/features/incidents/csv";
import { parseCsv } from "@/features/roster/import/csv";

describe("csvCell", () => {
  it.each([
    ["plain", "plain"],
    ["", ""],
    [null, ""],
    [undefined, ""],
    [42, "42"],
    ["a,b", '"a,b"'],
    ['say "hi"', '"say ""hi"""'],
    ["line\nbreak", '"line\nbreak"'],
    ["line\r\nbreak", '"line\r\nbreak"'],
    ["Zoë Ndlovu", "Zoë Ndlovu"],
  ])("%j -> %j", (input, expected) => {
    expect(csvCell(input)).toBe(expected);
  });

  it.each([
    ["=SUM(A1:A2)", "'=SUM(A1:A2)"],
    ["+27 82 000 0000", "'+27 82 000 0000"],
    ["-1", "'-1"],
    ["@cmd", "'@cmd"],
    ["\tindent", "'\tindent"],
  ])("neutralises formula %j", (input, expected) => {
    expect(csvCell(input)).toBe(expected);
  });

  it("neutralises and quotes together", () => {
    expect(csvCell('=HYPERLINK("x","y")')).toBe(`"'=HYPERLINK(""x"",""y"")"`);
    expect(csvCell("\rhidden")).toBe(`"'\rhidden"`);
  });

  it("leaves formula characters alone when not at the start", () => {
    expect(csvCell("a=b")).toBe("a=b");
  });
});

describe("toCsv", () => {
  it("starts with a BOM and uses CRLF", () => {
    const csv = toCsv([["a", "b"], ["1", "2"]]);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toBe("﻿a,b\r\n1,2\r\n");
  });

  it("round-trips through the RFC 4180 parser", () => {
    const rows = [["name", "note"], ["Thabo, Jr", 'He said "no"\nthen left'], ["Lindiwe", ""]];
    expect(parseCsv(toCsv(rows)).map((r) => r.cells)).toEqual(rows);
  });
});

const base: ExportIncident = {
  occurred_at: "2026-10-31T23:30:00Z",
  type: "positive",
  severity: "low",
  status: "approved",
  title: "Helped a friend",
  description: "Staff-only description.",
  parent_summary: "Shared summary.",
  reviewed_at: "2026-11-01T08:00:00Z",
  students: { first_name: "Amara", last_name: "Adeyemi", admission_number: "SJA-001", classes: { name: "Grade R Blue", grade: 0 } },
  observation_types: { label: "Sharing and kindness" },
  reporter: { full_name: "Ms Teacher" },
  reviewer: { full_name: "Mr Admin" },
};

describe("incident export rows", () => {
  it("has the spec's columns", () => {
    expect(EXPORT_HEADER).toHaveLength(15);
    expect(incidentExportRow(base)).toEqual([
      "2026-11-01 01:30",
      "Amara Adeyemi",
      "SJA-001",
      "Grade R Blue",
      "Grade R",
      "Positive observation",
      "Sharing and kindness",
      "Low",
      "Shared with parents",
      "Helped a friend",
      "Staff-only description.",
      "Shared summary.",
      "Ms Teacher",
      "Mr Admin",
      "2026-11-01 10:00",
    ]);
  });

  it("only includes the parent summary once approved", () => {
    expect(incidentExportRow({ ...base, status: "rejected" })[11]).toBe("");
  });

  it("copes with missing joins", () => {
    const row = incidentExportRow({ ...base, students: null, observation_types: null, reporter: null, reviewer: null, reviewed_at: null });
    expect(row[1]).toBe("");
    expect(row[4]).toBe("");
    expect(row[14]).toBe("");
  });

  it("writes a header row then one row per incident", () => {
    const csv = incidentsToCsv([base, { ...base, title: "=evil()" }]);
    const lines = csv.slice(1).split("\r\n");
    expect(lines[0]).toBe(EXPORT_HEADER.join(","));
    expect(lines).toHaveLength(4); // header, 2 rows, trailing empty
    expect(csv).toContain(",'=evil(),");
  });
});

describe("dates", () => {
  it("formats in school time", () => {
    expect(sastDateTime("2026-10-31T22:00:00Z")).toBe("2026-11-01 00:00");
    expect(sastDateTime(null)).toBe("");
  });

  it("names the file by the school date", () => {
    expect(exportFilename(new Date("2026-10-31T22:30:00Z"))).toBe("eduflow-incidents-2026-11-01.csv");
  });
});
