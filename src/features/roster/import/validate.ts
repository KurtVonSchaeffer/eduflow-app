import { parseGrade } from "@/features/classes/grade";
import { classSchema } from "@/features/classes/schemas";
import { studentSchema } from "@/features/roster/schemas";
import { CsvParseError, parseCsv } from "./csv";

export const IMPORT_COLUMNS = ["admission_number", "first_name", "last_name", "date_of_birth", "class_name", "grade"] as const;
const REQUIRED_COLUMNS = ["admission_number", "first_name", "last_name"] as const;
type Column = (typeof IMPORT_COLUMNS)[number];

export const MAX_IMPORT_ROWS = 2000;
export const MAX_IMPORT_BYTES = 1024 * 1024;

/** One data row, normalised. Values are kept (trimmed) even when the row has errors, for the preview. */
export type ImportRow = {
  /** Spreadsheet row number: the header is row 1. */
  line: number;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string | null;
  className: string | null;
  grade: number | null;
  errors: string[];
};

export type ImportValidation = { ok: true; rows: ImportRow[] } | { ok: false; error: string };

const DATE_FORMAT = "Use YYYY-MM-DD for the date of birth, e.g. 2016-03-14.";

// Same limits and messages as the single-learner form (studentSchema) and class form (classSchema).
const rowSchema = studentSchema.pick({ firstName: true, lastName: true, admissionNumber: true }).extend({
  className: classSchema.shape.name.optional(),
});

function isRealDate(v: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

function fail(error: string): ImportValidation {
  return { ok: false, error };
}

/** Parses and validates an import file. `today` (YYYY-MM-DD) is injectable for tests. */
export function validateImport(text: string, today = new Date().toISOString().slice(0, 10)): ImportValidation {
  let records;
  try {
    // Excel with South African settings separates with semicolons. None of our column names contain either.
    const header = text.replace(/^\ufeff/, "").split(/[\r\n]/).find((line) => line !== "") ?? "";
    records = parseCsv(text, header.includes(";") && !header.includes(",") ? ";" : ",");
  } catch (e) {
    if (e instanceof CsvParseError) return fail(`The file could not be read: ${e.message} Check for a missing closing quote.`);
    throw e;
  }
  if (records.length === 0) return fail("The file is empty. Download the template and add your learners to it.");

  // Header
  const header = records[0].cells.map((h) => h.trim().toLowerCase());
  const unknown = header.filter((h) => !(IMPORT_COLUMNS as readonly string[]).includes(h));
  if (unknown.length) {
    return fail(`Unknown column${unknown.length > 1 ? "s" : ""}: ${unknown.map((h) => `"${h}"`).join(", ")}. Use the column names from the template.`);
  }
  const repeated = header.filter((h, i) => header.indexOf(h) !== i);
  if (repeated.length) return fail(`The column "${repeated[0]}" appears more than once.`);
  const missing = REQUIRED_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length) return fail(`The file is missing the column${missing.length > 1 ? "s" : ""} ${missing.join(", ")}.`);
  const index = Object.fromEntries(IMPORT_COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<Column, number>;

  const data = records.slice(1).filter((r) => r.cells.some((c) => c.trim() !== ""));
  if (data.length === 0) return fail("The file has no learners in it. Add one learner per row under the header.");
  if (data.length > MAX_IMPORT_ROWS) {
    return fail(`The file has ${data.length.toLocaleString("en-ZA")} learners. Import at most ${MAX_IMPORT_ROWS.toLocaleString("en-ZA")} at a time.`);
  }

  const rows: ImportRow[] = data.map(({ line, cells }) => {
    const get = (c: Column) => (index[c] >= 0 ? (cells[index[c]] ?? "").trim() : "");
    const errors: string[] = [];
    if (cells.length !== header.length) errors.push(`This row has ${cells.length} values but the header has ${header.length}.`);

    const parsed = rowSchema.safeParse({
      admissionNumber: get("admission_number"),
      firstName: get("first_name"),
      lastName: get("last_name"),
      className: get("class_name") || undefined,
    });
    if (!parsed.success) {
      const order = ["admissionNumber", "firstName", "lastName", "className"];
      const issues = [...parsed.error.issues].sort((a, b) => order.indexOf(String(a.path[0])) - order.indexOf(String(b.path[0])));
      for (const issue of issues) errors.push(issue.message);
    }

    const dob = get("date_of_birth");
    if (dob) {
      if (!isRealDate(dob)) errors.push(DATE_FORMAT);
      else if (dob > today) errors.push("Date of birth can't be in the future.");
    }

    const grade = parseGrade(get("grade"));
    if (!grade.ok) errors.push("Grade must be R or a number from 1 to 12.");

    return {
      line,
      admissionNumber: get("admission_number").toUpperCase(),
      firstName: get("first_name"),
      lastName: get("last_name"),
      dateOfBirth: dob || null,
      className: get("class_name") || null,
      grade: grade.ok ? grade.grade : null,
      errors,
    };
  });

  // Duplicate admission numbers inside the file.
  const linesByAdmission = new Map<string, number[]>();
  for (const r of rows) {
    if (!r.admissionNumber) continue;
    linesByAdmission.set(r.admissionNumber, [...(linesByAdmission.get(r.admissionNumber) ?? []), r.line]);
  }
  for (const r of rows) {
    const others = (linesByAdmission.get(r.admissionNumber) ?? []).filter((l) => l !== r.line);
    if (others.length) r.errors.push(`Admission number ${r.admissionNumber} is also on row${others.length > 1 ? "s" : ""} ${others.join(", ")}.`);
  }

  return { ok: true, rows };
}
