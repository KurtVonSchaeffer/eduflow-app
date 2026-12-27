import { describe, expect, it } from "vitest";
import { absenceSchema } from "@/features/absences/schemas";
import { eventSchema } from "@/features/calendar/schemas";

const firstError = (r: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) => r.error?.issues[0].path[0];

describe("absenceSchema", () => {
  const parse = (fromDate: string, toDate: string, reason = "") => absenceSchema("2027-01-20").safeParse({ fromDate, toDate, reason });

  it("accepts today and trims the reason", () => {
    expect(parse("2027-01-20", "2027-01-20", " Fever ").data).toEqual({ fromDate: "2027-01-20", toDate: "2027-01-20", reason: "Fever" });
  });
  it.each([
    ["a day that has passed", "2027-01-19", "2027-01-20", "fromDate"],
    ["a day too far ahead", "2027-04-21", "2027-04-21", "fromDate"],
    ["a last day before the first", "2027-01-21", "2027-01-20", "toDate"],
    ["more than 30 days", "2027-01-20", "2027-02-20", "toDate"],
    ["a date that does not exist", "2027-02-30", "2027-03-01", "fromDate"],
  ])("rejects %s", (_name, from, to, path) => {
    expect(firstError(parse(from, to))).toBe(path);
  });
  it("rejects a long reason", () => expect(firstError(parse("2027-01-20", "2027-01-20", "x".repeat(201)))).toBe("reason"));
});

describe("eventSchema", () => {
  const base = { title: "Sports day", details: "", startsOn: "2027-03-05", endsOn: "", startTime: "", audience: "school" };

  it("ends the day it starts when no last day is given", () => {
    expect(eventSchema.parse(base)).toMatchObject({ endsOn: "2027-03-05", startTime: null, grade: null, classId: null });
  });
  it("keeps only the target that fits the audience", () => {
    expect(eventSchema.parse({ ...base, audience: "grade", grade: "0", classId: "" })).toMatchObject({ grade: 0, classId: null });
  });
  it.each([
    ["no name", { title: " " }, "title"],
    ["a last day before the first", { endsOn: "2027-03-04" }, "endsOn"],
    ["a bad time", { startTime: "25:00" }, "startTime"],
    ["no grade", { audience: "grade" }, "grade"],
    ["no class", { audience: "class" }, "classId"],
  ])("rejects %s", (_name, change, path) => {
    expect(firstError(eventSchema.safeParse({ ...base, ...change }))).toBe(path);
  });
});
