import { describe, expect, it } from "vitest";
import { parsePlanFilters, planMimeType, planSchema, planSizeProblem, planType, termLabel } from "@/features/plans/rules";

const bytes = (text: string) => new TextEncoder().encode(text);
const zip = (parts: string) => new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...bytes(parts)]);

describe("learning plan files", () => {
  it("tells PDF, Word and Excel by their contents", () => {
    expect(planType(planMimeType(bytes("%PDF-1.7\n"))!).label).toBe("PDF");
    expect(planType(planMimeType(zip("[Content_Types].xml word/document.xml"))!).extension).toBe("docx");
    expect(planType(planMimeType(zip("[Content_Types].xml xl/workbook.xml"))!).extension).toBe("xlsx");
  });

  it.each([
    ["an ordinary zip", zip("holiday.jpg")],
    ["a Word file with macros", zip("word/document.xml word/vbaProject.bin")],
    ["an old Word file", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])],
    ["text that only mentions Word", bytes("word/document.xml")],
    ["nothing", new Uint8Array()],
  ])("refuses %s", (_name, file) => {
    expect(planMimeType(file)).toBeNull();
  });

  it("limits the size to 5 MB", () => {
    expect(planSizeProblem(0)).toBe("That file is empty.");
    expect(planSizeProblem(5 * 1024 * 1024)).toBeNull();
    expect(planSizeProblem(5 * 1024 * 1024 + 1)).toBe("That file is bigger than 5 MB.");
  });
});

describe("learning plan details", () => {
  const form = { title: " Fractions ", subject: "Maths", grade: "0", year: "2026", term: "" };

  it("reads the form: Grade R, the whole year, private unless ticked", () => {
    const plan = planSchema.parse(form);
    expect(plan).toEqual({ title: "Fractions", subject: "Maths", grade: 0, year: 2026, term: null, shared: false });
    expect(termLabel(plan.term)).toBe("Whole year");
    expect(planSchema.parse({ ...form, term: "3", shared: "on" })).toMatchObject({ term: 3, shared: true });
    expect(planSchema.parse(plan)).toEqual(plan); // the server reads the same details again
  });

  it.each([
    [{ title: " " }, "title"],
    [{ subject: "" }, "subject"],
    [{ grade: undefined }, "grade"],
    [{ grade: "13" }, "grade"],
    [{ term: "5" }, "term"],
    [{ year: "" }, "year"],
    [{ year: "26" }, "year"],
  ])("refuses %o", (change, field) => {
    expect(planSchema.safeParse({ ...form, ...change }).error?.issues.map((i) => i.path[0])).toEqual([field]);
  });

  it("keeps only the filters it understands", () => {
    expect(parsePlanFilters({ q: " maths ", grade: "0", term: "2", year: "2025", mine: "1" })).toEqual({ q: "maths", grade: 0, term: 2, year: 2025, mine: true });
    expect(parsePlanFilters({ q: ["a", "b"], grade: "", term: "9", year: "x" })).toEqual({ q: "", grade: null, term: null, year: null, mine: false });
  });
});
