import { describe, expect, it } from "vitest";
import { readPastedMarks } from "@/features/marks/paste";

const learners = [
  { id: "amahle", firstName: "Amahle", lastName: "Dlamini", admissionNumber: "2026-041" },
  { id: "zoe", firstName: "Zoë", lastName: "O'Brien", admissionNumber: "0042" },
  { id: "sipho", firstName: "Sipho", lastName: "Mokoena", admissionNumber: "2026-044" },
];
const read = (text: string, more = learners) => readPastedMarks(text, more, { title: "Fractions test", outOf: 50 });
const filled = (text: string) => {
  const result = read(text);
  if (!result.ok) throw new Error(result.error);
  return result;
};

describe("finding the learner", () => {
  it.each([
    ["admission number", "Admission No.\tMark\n2026-044\t42"],
    ["surname first", "Learner\tMark\nMokoena, Sipho\t42"],
    ["name first, any capitals", "Name\tMark\nsipho MOKOENA\t42"],
    ["name and surname in two columns", "Name\tSurname\tMark\nSipho\tMokoena\t42"],
    ["name when the admission number is wrong", "Admission number\tLearner\tMark\nApr-26\tSipho Mokoena\t42"],
    ["two columns without headings", "Sipho Mokoena\t42"],
  ])("matches by %s", (_, text) => expect(filled(text)).toEqual({ ok: true, marks: [{ id: "sipho", mark: "42" }], problems: [] }));

  it("ignores accents, apostrophe style, and zeros a spreadsheet dropped", () => {
    expect(filled("Zoe O’Brien\t30").marks).toEqual([{ id: "zoe", mark: "30" }]);
    expect(filled("OBrien, Zoe\t30").marks).toEqual([{ id: "zoe", mark: "30" }]);
    expect(filled("42\t30").marks).toEqual([{ id: "zoe", mark: "30" }]);
  });

  it("does not guess between two learners with the same name", () => {
    const twins = [...learners, { ...learners[2], id: "other-sipho", admissionNumber: "2026-099" }];
    expect(read("Sipho Mokoena\t42\nAmahle Dlamini\t31", twins)).toEqual({
      ok: true,
      marks: [{ id: "amahle", mark: "31" }],
      problems: ["Sipho Mokoena could be more than one learner. Check the name and admission number, and copy both."],
    });
  });

  it("does not guess between admission numbers that differ only by zeros a spreadsheet dropped", () => {
    const pair = [...learners, { id: "ben", firstName: "Ben", lastName: "Fourie", admissionNumber: "42" }];
    expect(read("Admission number\tLearner\tMark\n42\tZoe OBrien\t30\n42\tBen Fourie\t20", pair)).toEqual({
      ok: true,
      marks: [{ id: "zoe", mark: "30" }, { id: "ben", mark: "20" }],
      problems: [],
    });
    expect(read("42\t30\nSipho Mokoena\t42", pair)).toMatchObject({ marks: [{ id: "sipho" }], problems: [expect.stringMatching(/^42 could be more than one learner/)] });
  });

  it("does not guess when the admission number and the name belong to different learners", () => {
    const { marks, problems } = filled("Admission number\tLearner\tMark\n2026-041\tSipho Mokoena\t42\n0042\tZoë O'Brien\t30");
    expect(marks).toEqual([{ id: "zoe", mark: "30" }]);
    expect(problems).toEqual([expect.stringMatching(/^Sipho Mokoena could be more than one learner/)]);
  });

  it("finds admission numbers under a heading like Learner", () => {
    expect(filled("Learner\tMark\n42\t30").marks).toEqual([{ id: "zoe", mark: "30" }]);
  });

  it("does not choose between a mark and an absence for one learner", () => {
    const { marks, problems } = filled("Sipho Mokoena\t42\nSipho Mokoena\tabs\nAmahle Dlamini\t31");
    expect(marks).toEqual([{ id: "amahle", mark: "31" }]);
    expect(problems).toEqual(["Sipho Mokoena is in the list more than once."]);
  });

  it("says which row has a mark but no learner", () => {
    const { marks, problems } = filled("Learner\tMark\n\t30\nSipho Mokoena\t42\n\t");
    expect(marks).toEqual([{ id: "sipho", mark: "42" }]);
    expect(problems).toEqual(["Row 2: “30” has no learner next to it."]);
  });

  it("does not choose between two marks for one learner", () => {
    const { marks, problems } = filled("Sipho Mokoena\t42\nMokoena Sipho\t24\nAmahle Dlamini\t31");
    expect(marks).toEqual([{ id: "amahle", mark: "31" }]);
    expect(problems).toEqual(["Mokoena Sipho is in the list more than once."]);
  });
});

describe("finding the marks", () => {
  it("uses the column named after the assessment, below any title rows", () => {
    const sheet = "Grade 4B marks\n\nLearner\tSpelling\tFractions Test\tMark\nSipho Mokoena\t9\t42\t51";
    expect(filled(sheet).marks).toEqual([{ id: "sipho", mark: "42" }]);
  });

  it("skips the heading row of two plain columns", () => {
    for (const heading of ["Learner\tTest 3", "Class list\tMark", "Class list\tFractions test"]) {
      expect(filled(`${heading}\nSipho Mokoena\t42`)).toEqual({ ok: true, marks: [{ id: "sipho", mark: "42" }], problems: [] });
    }
  });

  it("reads learners listed above the heading row too", () => {
    const { marks, problems } = filled("Grade 4B marks\nSipho Mokoena\t42\nZoë O'Brien\t30\nLearner\tMark\nSipho Mokoena\t24\nAmahle Dlamini\t31");
    expect(marks).toEqual([{ id: "zoe", mark: "30" }, { id: "amahle", mark: "31" }]);
    expect(problems).toEqual(["Sipho Mokoena is in the list more than once."]);
  });

  it("reports a learner who isn't in the class, even without a mark", () => {
    const { marks, problems } = filled("Learner\tMark\nBen Fourie\t\nThandi Nkosi\tabs\nAmahle Dlamini\tabs\nSipho Mokoena\t42");
    expect(marks).toEqual([{ id: "sipho", mark: "42" }]);
    expect(problems).toEqual(["Ben Fourie is not in this class.", "Thandi Nkosi is not in this class."]);
  });

  it("reports a first row it can't use when it isn't a heading", () => {
    expect(filled("Ben Fourie\tbad\nSipho Mokoena\t42").problems).toEqual(["Ben Fourie is not in this class."]);
  });

  it("never reads the learners' own column as marks, whatever the assessment is called", () => {
    const text = "Admission number\tLearner\tMark\n0042\tZoë O'Brien\t30";
    expect(readPastedMarks(text, learners, { title: "Admission number", outOf: 50 })).toMatchObject({ marks: [{ id: "zoe", mark: "30" }] });
  });

  it("reads decimals with a comma and leaves out learners who missed it", () => {
    const { marks, problems } = filled("Sipho Mokoena\t35,5\nAmahle Dlamini\tabs\nZoë O'Brien\t");
    expect(marks).toEqual([{ id: "sipho", mark: "35.5" }]);
    expect(problems).toEqual([]);
  });

  it("lists what it could not use and fills in the rest", () => {
    const { marks, problems } = filled("Learner\tMark\nSipho Mokoena\t42\nAmahle Dlamini\t55\nZoë O'Brien\t62%\nBen Fourie\t20");
    expect(marks).toEqual([{ id: "sipho", mark: "42" }]);
    expect(problems).toEqual([
      "Amahle Dlamini: 55 is more than 50.",
      "Zoë O'Brien: “62%” is not a mark. Marks are numbers, with at most one decimal.",
      "Ben Fourie is not in this class.",
    ]);
  });
});

describe("when nothing can be filled in", () => {
  it("lists every problem", () => {
    const result = read("A\t1\nB\t2\nC\t3\nD\t4");
    expect(!result.ok && result.error).toBe("No marks could be filled in. A is not in this class. B is not in this class. C is not in this class. D is not in this class.");
  });

  it.each([
    ["", /Paste the learners and their marks/],
    ["Learner\tTest 1\tTest 2\nSipho Mokoena\t1\t2", /“Mark” or “Fractions test”/],
    ["Learner\tAdmission number\nZoë O'Brien\t0042", /name the marks column/],
    ["Ben Fourie\t20", /Ben Fourie is not in this class/],
    ["Sipho Mokoena\t", /no marks/],
    ['Learner\tMark\n"Sipho\t42', /could not be read/],
  ])("explains %j", (text, message) => {
    const result = read(text);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatch(message);
  });
});
