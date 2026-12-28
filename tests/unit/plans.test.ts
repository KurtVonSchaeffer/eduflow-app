import { crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { parsePlanFilters, planFileName, planMimeType, planSchema, planSizeProblem, planType, termLabel } from "@/features/plans/rules";

const bytes = (text: string) => new TextEncoder().encode(text);

/** A real zip archive (stored, not compressed) with these files in it. */
function zip(files: Record<string, string>, comment = ""): Uint8Array {
  const entries = Object.entries(files).map(([name, content]) => ({ name: Buffer.from(name), data: Buffer.from(content) }));
  const header = (signature: number, size: number, e: (typeof entries)[number], shift: number) => {
    const h = Buffer.alloc(size);
    h.writeUInt32LE(signature, 0);
    h.writeUInt32LE(crc32(e.data), 14 + shift);
    h.writeUInt32LE(e.data.length, 18 + shift);
    h.writeUInt32LE(e.data.length, 22 + shift);
    h.writeUInt16LE(e.name.length, 26 + shift);
    return h;
  };
  const locals = entries.map((e) => Buffer.concat([header(0x04034b50, 30, e, 0), e.name, e.data]));
  const directory = Buffer.concat(
    entries.map((e, n) => {
      const h = header(0x02014b50, 46, e, 2);
      h.writeUInt32LE(locals.slice(0, n).reduce((sum, l) => sum + l.length, 0), 42);
      return Buffer.concat([h, e.name]);
    }),
  );
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(locals.reduce((sum, l) => sum + l.length, 0), 16);
  end.writeUInt16LE(comment.length, 20);
  return new Uint8Array(Buffer.concat([...locals, directory, end, Buffer.from(comment)]));
}
const TYPES = "[Content_Types].xml";

describe("learning plan files", () => {
  it("tells PDF, Word and Excel by their contents", () => {
    expect(planType(planMimeType(bytes("%PDF-1.7\n"))!).label).toBe("PDF");
    expect(planType(planMimeType(zip({ [TYPES]: "", "word/document.xml": "<w/>" }, "a comment"))!).extension).toBe("docx");
    expect(planType(planMimeType(zip({ [TYPES]: "", "xl/workbook.xml": "<x/>" }))!).extension).toBe("xlsx");
  });

  it.each([
    ["an ordinary zip", zip({ "holiday.jpg": "x" })],
    ["a zip that only mentions Word", zip({ [TYPES]: "", "readme.txt": "word/document.xml" })],
    ["a zip cut off part way", zip({ [TYPES]: "", "word/document.xml": "" }).slice(0, -30)],
    ["a Word file with macros", zip({ [TYPES]: "", "word/document.xml": "", "word/vbaProject.bin": "x" })],
    ["an old Word file", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])],
    ["text that only mentions Word", bytes("word/document.xml")],
    ["nothing", new Uint8Array()],
  ])("refuses %s", (_name, file) => {
    expect(planMimeType(file)).toBeNull();
  });

  it("downloads under a name that ends in the checked type", () => {
    const word = planMimeType(zip({ [TYPES]: "", "word/document.xml": "" }))!;
    expect(planFileName("Breuke térm 1.DOCX", word)).toBe("Breuke térm 1.DOCX");
    expect(planFileName("macros.docm", word)).toBe("macros.docm.docx");
    expect(planFileName("page.html", "application/pdf")).toBe("page.html.pdf");
    expect(planFileName(`${"a".repeat(200)}.docm`, word)).toMatch(/^a+\.docx$|\.docm\.docx$/);
    expect(planFileName(`${"a".repeat(200)}.docm`, word).length).toBeLessThanOrEqual(120);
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
