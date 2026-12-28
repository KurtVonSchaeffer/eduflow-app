import { describe, expect, it } from "vitest";
import { classifyImport, toImportPayload, type ExistingClass, type ExistingStudent } from "@/features/roster/import/classify";
import { IMPORT_TEMPLATE_CSV } from "@/features/roster/import/template";
import { MAX_IMPORT_ROWS, validateImport, type ImportRow } from "@/features/roster/import/validate";

const HEADER = "admission_number,first_name,last_name,date_of_birth,class_name,grade";
const TODAY = "2026-11-01";
const csv = (...lines: string[]) => [HEADER, ...lines].join("\n");

function rowsOf(text: string): ImportRow[] {
  const r = validateImport(text, TODAY);
  if (!r.ok) throw new Error(r.error);
  return r.rows;
}

describe("validateImport — file level", () => {
  it("rejects an empty file", () => {
    expect(validateImport("", TODAY)).toEqual({ ok: false, error: expect.stringMatching(/empty/i) });
  });

  it("rejects a file with only a header", () => {
    expect(validateImport(HEADER + "\n", TODAY)).toEqual({ ok: false, error: expect.stringMatching(/no learners/i) });
  });

  it("rejects missing required columns", () => {
    const r = validateImport("admission_number,first_name\nA1,Lerato", TODAY);
    expect(r).toEqual({ ok: false, error: expect.stringContaining("last_name") });
  });

  it("rejects unknown columns so typos are caught", () => {
    const r = validateImport("admission_number,firstname,last_name\nA1,Lerato,Mokoena", TODAY);
    expect(r).toEqual({ ok: false, error: expect.stringContaining("firstname") });
  });

  it("rejects repeated columns", () => {
    const r = validateImport("admission_number,first_name,last_name,last_name\nA1,L,M,M", TODAY);
    expect(r).toEqual({ ok: false, error: expect.stringContaining("last_name") });
  });

  it("accepts columns in any order and case, and optional columns left out", () => {
    const rows = rowsOf("Last_Name, FIRST_NAME ,admission_number\nMokoena,Lerato,a-1");
    expect(rows[0]).toMatchObject({ admissionNumber: "A-1", firstName: "Lerato", lastName: "Mokoena", dateOfBirth: null, className: null, grade: null, errors: [] });
  });

  it("rejects more than the row limit", () => {
    const lines = Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => `A${i},F,L,,,`);
    expect(validateImport(csv(...lines), TODAY)).toEqual({ ok: false, error: expect.stringMatching(/at most 2\s?000/) });
  });

  it("accepts exactly the row limit", () => {
    const lines = Array.from({ length: MAX_IMPORT_ROWS }, (_, i) => `A${i},F,L,,,`);
    expect(validateImport(csv(...lines), TODAY).ok).toBe(true);
  });

  it("reports an unclosed quote as a file error", () => {
    expect(validateImport(csv('A1,"Lerato,Mokoena,,,'), TODAY)).toEqual({ ok: false, error: expect.stringMatching(/quote/i) });
  });
});

describe("validateImport — rows", () => {
  it("normalises a valid row", () => {
    const [row] = rowsOf(csv(" sja-101 , Lerato , Mokoena ,2016-03-14, Grade 4C ,4"));
    expect(row).toEqual({
      line: 2,
      admissionNumber: "SJA-101",
      firstName: "Lerato",
      lastName: "Mokoena",
      dateOfBirth: "2016-03-14",
      className: "Grade 4C",
      grade: 4,
      errors: [],
    });
  });

  it("uses spreadsheet row numbers, counting blank lines", () => {
    const rows = rowsOf(csv("A1,F,L,,,", "", "A2,F,L,,,"));
    expect(rows.map((r) => r.line)).toEqual([2, 4]);
  });

  it("skips rows where every value is blank", () => {
    expect(rowsOf(csv("A1,F,L,,,", ",,,,,", "A2,F,L,,,"))).toHaveLength(2);
  });

  it("parses Grade R and blank grades", () => {
    const rows = rowsOf(csv("A1,F,L,,Grade R1,R", "A2,F,L,,Grade 3B,", "A3,F,L,,Grade 3C,grade 3"));
    expect(rows.map((r) => r.grade)).toEqual([0, null, 3]);
  });

  it("flags an invalid grade", () => {
    const [row] = rowsOf(csv("A1,F,L,,Grade 13A,13"));
    expect(row.errors).toEqual([expect.stringMatching(/grade/i)]);
  });

  it("enforces the roster limits", () => {
    const long = (n: number) => "x".repeat(n);
    const rows = rowsOf(
      csv(
        `${long(31)},F,L,,,`,
        `A2,${long(81)},L,,,`,
        `A3,F,${long(81)},,,`,
        `A4,F,L,,${long(61)},`,
        `A5,${long(80)},${long(80)},,${long(60)},`,
        `${long(30)},F,L,,,`,
      ),
    );
    expect(rows[0].errors).toEqual(["Admission number is too long."]);
    expect(rows[1].errors).toEqual(["First name is too long."]);
    expect(rows[2].errors).toEqual(["Last name is too long."]);
    expect(rows[3].errors).toEqual(["Class name is too long."]);
    expect(rows[4].errors).toEqual([]);
    expect(rows[5].errors).toEqual([]);
  });

  it("requires admission number, first name and last name", () => {
    const [row] = rowsOf(csv(",,,,,4"));
    expect(row.errors).toEqual(["Enter an admission number.", "Enter a first name.", "Enter a last name."]);
  });

  it("requires dates as YYYY-MM-DD and not in the future", () => {
    const rows = rowsOf(csv("A1,F,L,14/03/2016,,", "A2,F,L,2016-02-30,,", "A3,F,L,2026-11-02,,", "A4,F,L,2026-11-01,,", "A5,F,L,2016-3-4,,"));
    expect(rows[0].errors).toEqual(["Use YYYY-MM-DD for the date of birth, e.g. 2016-03-14."]);
    expect(rows[1].errors).toEqual(["Use YYYY-MM-DD for the date of birth, e.g. 2016-03-14."]);
    expect(rows[2].errors).toEqual(["Date of birth can't be in the future."]);
    expect(rows[3].errors).toEqual([]);
    expect(rows[4].errors).toEqual(["Use YYYY-MM-DD for the date of birth, e.g. 2016-03-14."]);
  });

  it("flags duplicate admission numbers on every row that shares one", () => {
    const rows = rowsOf(csv("A1,F,L,,,", "a1,G,M,,,", "A2,H,N,,,"));
    expect(rows[0].errors).toEqual(["Admission number A1 is also on row 3."]);
    expect(rows[1].errors).toEqual(["Admission number A1 is also on row 2."]);
    expect(rows[2].errors).toEqual([]);
  });

  it("flags rows with the wrong number of values", () => {
    const [row] = rowsOf(csv("A1,F,L,,,,extra"));
    expect(row.errors).toEqual(["This row has 7 values but the header has 6."]);
  });
});

describe("classifyImport", () => {
  const classes: ExistingClass[] = [
    { id: "c-old", name: "Grade 5A", academicYear: "2025-2026", createdAt: "2025-01-01T00:00:00Z" },
    { id: "c-5a", name: "Grade 5A", academicYear: "2026-2027", createdAt: "2026-01-01T00:00:00Z" },
    { id: "c-6a", name: "Grade 6A", academicYear: "2026-2027", createdAt: "2026-01-01T00:00:00Z" },
  ];
  const students: ExistingStudent[] = [
    { admissionNumber: "SJA-001", firstName: "Amara", lastName: "Adeyemi", dateOfBirth: "2015-02-21", classId: "c-5a", status: "active" },
    { admissionNumber: "SJA-002", firstName: "Ben", lastName: "Brown", dateOfBirth: null, classId: null, status: "withdrawn" },
  ];

  it("classifies new, updated, unchanged and error rows with counts", () => {
    const rows = rowsOf(
      csv(
        "SJA-001,Amara,Adeyemi,,grade 5a,", // unchanged: blank date keeps current, class matched case-insensitively
        "SJA-002,Benjamin,Brown,,,", // updated (and withdrawn)
        "SJA-900,Lerato,Mokoena,2016-03-14,Grade 6A,6", // new, existing class
        "SJA-901,,Dlamini,,,", // error
      ),
    );
    const preview = classifyImport(rows, students, classes);
    expect(preview.rows.map((r) => r.action)).toEqual(["unchanged", "update", "new", "error"]);
    expect(preview.counts).toEqual({ new: 1, updated: 1, unchanged: 1, errors: 1 });
    expect(preview.rows[1].withdrawn).toBe(true);
    expect(preview.rows[0].withdrawn).toBe(false);
    expect(preview.newClasses).toEqual([]);
  });

  it("treats a changed class or date as an update", () => {
    const rows = rowsOf(csv("SJA-001,Amara,Adeyemi,,Grade 6A,", "SJA-002,Ben,Brown,2015-05-05,,"));
    expect(classifyImport(rows, students, classes).rows.map((r) => r.action)).toEqual(["update", "update"]);
  });

  it("marks rows whose class doesn't exist yet as new classes", () => {
    const rows = rowsOf(csv("SJA-900,A,B,,Grade 4C,4", "SJA-901,C,D,,grade 4c,", "SJA-001,Amara,Adeyemi,,Grade 4C,4"));
    const preview = classifyImport(rows, students, classes);
    expect(preview.rows.map((r) => r.newClass)).toEqual([true, true, true]);
    expect(preview.rows.map((r) => r.action)).toEqual(["new", "new", "update"]);
    expect(preview.newClasses).toEqual(["Grade 4C"]);
  });

  it("flags a new class given two different grades", () => {
    const rows = rowsOf(csv("SJA-900,A,B,,Grade 4C,4", "SJA-901,C,D,,Grade 4C,5", "SJA-902,E,F,,Grade 6A,7"));
    const preview = classifyImport(rows, students, classes);
    expect(preview.rows[0].errors).toEqual(["Grade 4C is given more than one grade in this file."]);
    expect(preview.rows[1].errors).toEqual(["Grade 4C is given more than one grade in this file."]);
    expect(preview.rows[2].errors).toEqual([]); // existing class: grade column is ignored
    expect(preview.counts.errors).toBe(2);
  });

  it("builds the database payload from valid rows", () => {
    const rows = rowsOf(csv("SJA-900,Lerato,Mokoena,2016-03-14,Grade R1,R", "SJA-901,Sipho,Dlamini,,,"));
    expect(toImportPayload(rows)).toEqual([
      { admission_number: "SJA-900", first_name: "Lerato", last_name: "Mokoena", date_of_birth: "2016-03-14", class_name: "Grade R1", grade: 0 },
      { admission_number: "SJA-901", first_name: "Sipho", last_name: "Dlamini", date_of_birth: null, class_name: null, grade: null },
    ]);
  });
});

describe("IMPORT_TEMPLATE_CSV", () => {
  it("has the header and example rows that pass validation", () => {
    expect(IMPORT_TEMPLATE_CSV.split("\r\n")[0]).toBe(HEADER);
    const rows = rowsOf(IMPORT_TEMPLATE_CSV);
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.errors.length === 0)).toBe(true);
  });
});

it("finds the semicolons when the file starts with an empty line", () => {
  for (const start of ["\r\n", "\ufeff\r\n"]) {
    expect(validateImport(`${start}admission_number;first_name;last_name\r\nA1;Sipho;Mokoena\r\n`, "2027-01-01")).toMatchObject({ ok: true, rows: [{ firstName: "Sipho", errors: [] }] });
  }
});

it("reads a file Excel saved with semicolons (South African settings)", () => {
  const result = validateImport("admission_number;first_name;last_name;class_name\r\nA1;Sipho;Mokoena;Grade 4B\r\n", "2027-01-01");
  expect(result).toMatchObject({ ok: true, rows: [{ admissionNumber: "A1", firstName: "Sipho", lastName: "Mokoena", className: "Grade 4B", errors: [] }] });
});
