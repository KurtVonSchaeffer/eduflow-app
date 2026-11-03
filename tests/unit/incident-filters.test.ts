import { describe, expect, it } from "vitest";
import {
  applyIncidentFilters,
  filtersForAudit,
  filtersToSearchParams,
  hasActiveFilters,
  parseAdminIncidentFilters,
  parseIncidentFilters,
  parseIsoDate,
  parseTeacherIncidentFilters,
  sastDayStart,
  sastNextDayStart,
  studentEmbed,
  withQuery,
  type FilterableQuery,
} from "@/features/incidents/filters";

const CLASS_ID = "00000000-0000-4000-8000-000000000011";
const TYPE_ID = "00000000-0000-4000-8000-0000000000aa";

describe("parseIncidentFilters", () => {
  it("returns empty filters for no params", () => {
    expect(parseIncidentFilters({})).toEqual({
      q: null,
      classId: null,
      grade: null,
      type: null,
      status: null,
      from: null,
      to: null,
      page: 1,
    });
  });

  it("reads every valid filter", () => {
    const f = parseIncidentFilters({
      q: "  Amara  ",
      classId: CLASS_ID.toUpperCase(),
      grade: "R",
      type: "health",
      status: "approved",
      from: "2026-10-01",
      to: "2026-10-31",
      page: "3",
    });
    expect(f).toEqual({
      q: "amara",
      classId: CLASS_ID,
      grade: 0,
      type: { kind: "category", value: "health" },
      status: "approved",
      from: "2026-10-01",
      to: "2026-10-31",
      page: 3,
    });
  });

  it("accepts an observation type id", () => {
    expect(parseIncidentFilters({ type: TYPE_ID }).type).toEqual({ kind: "observation", id: TYPE_ID });
  });

  it("accepts URLSearchParams and takes the first of repeated values", () => {
    expect(parseIncidentFilters(new URLSearchParams("grade=7&grade=8")).grade).toBe(7);
    expect(parseIncidentFilters({ grade: ["9", "10"] }).grade).toBe(9);
  });

  it("ignores invalid values instead of failing", () => {
    const f = parseIncidentFilters({
      q: "   ",
      classId: "not-a-uuid",
      grade: "13",
      type: "violent",
      status: "deleted",
      from: "2026-02-30",
      to: "yesterday",
      page: "-2",
    });
    expect(f).toEqual(parseIncidentFilters({}));
  });

  it.each(["0", "abc", "1.5", "", "9999999"])("treats page %j as page 1", (page) => {
    expect(parseIncidentFilters({ page }).page).toBe(1);
  });

  it("caps very long searches", () => {
    expect(parseIncidentFilters({ q: "x".repeat(300) }).q).toHaveLength(100);
  });

  it("drops both dates when from is after to", () => {
    const f = parseIncidentFilters({ from: "2026-10-31", to: "2026-10-01" });
    expect([f.from, f.to]).toEqual([null, null]);
  });

  it("allows a single day and open-ended ranges", () => {
    expect(parseIncidentFilters({ from: "2026-10-05", to: "2026-10-05" })).toMatchObject({ from: "2026-10-05", to: "2026-10-05" });
    expect(parseIncidentFilters({ to: "2026-10-05" })).toMatchObject({ from: null, to: "2026-10-05" });
  });

  it("respects allowed statuses, defaults and status=all", () => {
    const opts = { allowedStatuses: ["submitted", "approved"] as const, defaultStatus: "submitted" as const };
    expect(parseIncidentFilters({ status: "draft" }, opts).status).toBe("submitted");
    expect(parseIncidentFilters({ status: "approved" }, opts).status).toBe("approved");
    expect(parseIncidentFilters({ status: "all" }, opts).status).toBeNull();
  });
});

describe("parseIsoDate", () => {
  it.each([
    ["2026-11-01", "2026-11-01"],
    ["2028-02-29", "2028-02-29"],
    ["2026-02-29", null],
    ["2026-13-01", null],
    ["26-11-01", null],
    ["2026-11-01T00:00", null],
    [undefined, null],
  ])("%j -> %j", (input, expected) => {
    expect(parseIsoDate(input)).toBe(expected);
  });
});

describe("admin and teacher parsing", () => {
  it("admin review queue is always submitted", () => {
    expect(parseAdminIncidentFilters({ status: "approved" })).toMatchObject({ view: "review", filters: { status: "submitted" } });
    expect(parseAdminIncidentFilters({ status: "all" }).filters.status).toBe("submitted");
  });

  it("admin all view offers visible statuses only", () => {
    expect(parseAdminIncidentFilters({ view: "all" }).filters.status).toBeNull();
    expect(parseAdminIncidentFilters({ view: "all", status: "rejected" }).filters.status).toBe("rejected");
    expect(parseAdminIncidentFilters({ view: "all", status: "draft" }).filters.status).toBeNull();
  });

  it("teacher may filter by any status, default all", () => {
    expect(parseTeacherIncidentFilters({}).status).toBeNull();
    expect(parseTeacherIncidentFilters({ status: "draft" }).status).toBe("draft");
  });
});

describe("SAST day bounds", () => {
  it("starts a day at 22:00 UTC the evening before", () => {
    expect(sastDayStart("2026-11-01")).toBe("2026-10-31T22:00:00.000Z");
  });
  it("ends a day at the next day's start (exclusive)", () => {
    expect(sastNextDayStart("2026-11-01")).toBe("2026-11-01T22:00:00.000Z");
    expect(sastNextDayStart("2026-12-31")).toBe("2026-12-31T22:00:00.000Z");
  });
});

describe("hasActiveFilters", () => {
  it("ignores status and page", () => {
    expect(hasActiveFilters(parseIncidentFilters({ status: "draft", page: "2" }))).toBe(false);
    expect(hasActiveFilters(parseIncidentFilters({ grade: "R" }))).toBe(true);
  });
});

describe("filtersToSearchParams", () => {
  it("round-trips through the parser", () => {
    const f = parseIncidentFilters({ q: "sja-001", classId: CLASS_ID, grade: "0", type: TYPE_ID, status: "approved", from: "2026-10-01", to: "2026-10-02", page: "2" });
    const params = filtersToSearchParams(f, {}, { includePage: true });
    expect(parseIncidentFilters(params)).toEqual(f);
    expect(params.get("grade")).toBe("R");
  });

  it("omits defaults and keeps extras", () => {
    const f = parseIncidentFilters({}, { defaultStatus: "submitted" });
    expect(filtersToSearchParams(f, { view: "all" }, { defaultStatus: "submitted" }).toString()).toBe("view=all");
    expect(filtersToSearchParams(parseIncidentFilters({}), {}, { defaultStatus: "submitted" }).toString()).toBe("status=all");
  });

  it("builds clean links", () => {
    expect(withQuery("/admin/incidents", new URLSearchParams())).toBe("/admin/incidents");
    expect(withQuery("/admin/incidents", new URLSearchParams("q=a b"))).toBe("/admin/incidents?q=a+b");
  });
});

describe("applyIncidentFilters", () => {
  type Call = [string, string, unknown];
  class Recorder implements FilterableQuery<Recorder> {
    calls: Call[] = [];
    eq(c: string, v: unknown) { this.calls.push(["eq", c, v]); return this; }
    ilike(c: string, v: string) { this.calls.push(["ilike", c, v]); return this; }
    gte(c: string, v: unknown) { this.calls.push(["gte", c, v]); return this; }
    lt(c: string, v: unknown) { this.calls.push(["lt", c, v]); return this; }
  }

  it("applies nothing for empty filters", () => {
    expect(applyIncidentFilters(new Recorder(), parseIncidentFilters({})).calls).toEqual([]);
  });

  it("maps every filter to its column", () => {
    const f = parseIncidentFilters({ q: "50%_off", classId: CLASS_ID, grade: "4", type: "positive", status: "approved", from: "2026-10-01", to: "2026-10-31" });
    expect(applyIncidentFilters(new Recorder(), f).calls).toEqual([
      ["eq", "status", "approved"],
      ["ilike", "students.search_text", "%50\\%\\_off%"],
      ["eq", "students.class_id", CLASS_ID],
      ["eq", "students.classes.grade", 4],
      ["eq", "type", "positive"],
      ["gte", "occurred_at", "2026-09-30T22:00:00.000Z"],
      ["lt", "occurred_at", "2026-10-31T22:00:00.000Z"],
    ]);
  });

  it("filters observation types by id", () => {
    const calls = applyIncidentFilters(new Recorder(), parseIncidentFilters({ type: TYPE_ID })).calls;
    expect(calls).toEqual([["eq", "observation_type_id", TYPE_ID]]);
  });

  it("uses inner joins only when a learner, class or grade filter needs them", () => {
    expect(studentEmbed(parseIncidentFilters({}))).toBe("students(first_name, last_name, admission_number, classes(name, grade))");
    expect(studentEmbed(parseIncidentFilters({ q: "a" }), "id")).toBe("students!inner(id, classes(name, grade))");
    expect(studentEmbed(parseIncidentFilters({ grade: "5" }), "id")).toBe("students!inner(id, classes!inner(name, grade))");
  });
});

describe("filtersForAudit", () => {
  it("records the filters without paging", () => {
    expect(filtersForAudit(parseIncidentFilters({ q: "amara", grade: "R", page: "4" }))).toEqual({ q: "amara", grade: 0, status: "all" });
  });
});
