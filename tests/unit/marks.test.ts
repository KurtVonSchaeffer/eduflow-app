import { describe, expect, it } from "vitest";
import { achievementLevel, subjectSummary, termFrom, termOf } from "@/features/marks/logic";
import { assessmentSchema, learnerFields, markSchema } from "@/features/marks/schemas";

describe("terms and levels", () => {
  it.each([["2027-01-13", 1], ["2027-04-01", 2], ["2027-09-30", 3], ["2027-12-01", 4]])("puts %s in term %i", (date, term) => expect(termOf(date)).toBe(term));
  it("ignores a term that does not exist", () => {
    expect(termFrom("3", 1)).toBe(3);
    expect(termFrom("5", 1)).toBe(1);
    expect(termFrom(undefined, 2)).toBe(2);
    expect(termFrom(["1", "2"], 4)).toBe(4);
  });
  it.each([[100, 7], [80, 7], [79, 6], [50, 4], [30, 2], [29, 1], [0, 1]])("%i%% is level %i", (percent, level) => expect(achievementLevel(percent).level).toBe(level));
  it("lists subjects in one line", () => expect(subjectSummary([{ subject: "English", percent: 64 }, { subject: "Maths", percent: 70 }])).toBe("English 64%, Maths 70%"));
});

describe("markSchema", () => {
  it.each([["", null], ["0", 0], ["42", 42], ["7.5", 7.5], [" 7,5 ", 7.5]])("reads %j", (typed, mark) => expect(markSchema.parse(typed)).toBe(mark));
  it.each(["-1", "abc", "7.55", "1e3", "5/10"])("refuses %j", (typed) => expect(markSchema.safeParse(typed).success).toBe(false));
});

it("reads one row per learner from the form and ignores other fields", () => {
  const form = new FormData();
  form.set("mark-a", "5");
  form.set("mark-b", "");
  form.set("shared", "on");
  expect(learnerFields(form, "mark-")).toEqual([{ studentId: "a", value: "5" }, { studentId: "b", value: "" }]);
});

describe("assessmentSchema", () => {
  const base = { subject: " Maths ", title: "Test 1", term: "1", outOf: "50", date: "2027-02-01" };
  it("trims and converts", () => expect(assessmentSchema.parse(base)).toEqual({ subject: "Maths", title: "Test 1", term: 1, outOf: 50, date: "2027-02-01" }));
  it.each([{ subject: " " }, { title: "" }, { term: "5" }, { outOf: "0" }, { outOf: "12.5" }, { outOf: "1001" }, { date: "2027-02-30" }])("refuses %j", (change) =>
    expect(assessmentSchema.safeParse({ ...base, ...change }).success).toBe(false),
  );
});
