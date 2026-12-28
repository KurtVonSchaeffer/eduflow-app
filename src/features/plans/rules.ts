/** What a learning plan's file may be: PDF, Word or Excel, told by its contents and never by its name. */
import { z } from "zod";
import { ATTACHMENT_MAX_BYTES, displayFileName, sniffMimeType } from "@/features/attachments/rules";
import { MAX_GRADE, MIN_GRADE } from "@/features/classes/grade";

export const PLAN_TITLE_MAX = 120;
export const PLAN_SUBJECT_MAX = 60;
export const TERMS = [1, 2, 3, 4] as const;
const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const PLAN_TYPES = {
  "application/pdf": { extension: "pdf", label: "PDF" },
  [WORD]: { extension: "docx", label: "Word" },
  [EXCEL]: { extension: "xlsx", label: "Excel" },
} as const;
export type PlanMime = keyof typeof PLAN_TYPES;

export const PLAN_ACCEPT = ".pdf,.docx,.xlsx";
export const PLAN_RULES_TEXT = "PDF, Word (.docx) or Excel (.xlsx), up to 5 MB.";
export const PLAN_WRONG_TYPE = "Only PDF, Word (.docx) and Excel (.xlsx) files can be added. Save an older Word or Excel file in the new format first.";

export function isPlanMime(value: string): value is PlanMime {
  return Object.hasOwn(PLAN_TYPES, value);
}

export function planType(mime: string): { extension: string; label: string } {
  return isPlanMime(mime) ? PLAN_TYPES[mime] : { extension: "", label: "File" };
}

/** The name a plan downloads as. It always ends in its checked type: Office decides by that ending whether macros may run. */
export function planFileName(name: string, mime: PlanMime): string {
  const shown = displayFileName(name);
  const ending = `.${PLAN_TYPES[mime].extension}`;
  return shown.toLowerCase().endsWith(ending) ? shown : displayFileName(`${shown}${ending}`);
}

const ZIP_END = 0x06054b50; // "end of central directory" record, 22 bytes plus a comment of up to 65,535
const ZIP_ENTRY = 0x02014b50;
const ZIP_END_BYTES = 22;
const ZIP_ENTRY_BYTES = 46;
const ZIP_COMMENT_MAX = 0xffff;

/** The names of the files in a zip, read from its directory; null when it isn't a readable zip. */
function zipNames(bytes: Uint8Array): string[] | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - ZIP_END_BYTES;
  const lowest = Math.max(0, end - ZIP_COMMENT_MAX);
  while (end >= lowest && view.getUint32(end, true) !== ZIP_END) end -= 1;
  if (end < lowest) return null;
  const count = view.getUint16(end + 10, true);
  const names: string[] = [];
  let at = view.getUint32(end + 16, true);
  for (let i = 0; i < count; i += 1) {
    if (at + ZIP_ENTRY_BYTES > end || view.getUint32(at, true) !== ZIP_ENTRY) return null;
    const nameLength = view.getUint16(at + 28, true);
    names.push(new TextDecoder().decode(bytes.subarray(at + ZIP_ENTRY_BYTES, at + ZIP_ENTRY_BYTES + nameLength)).toLowerCase());
    at += ZIP_ENTRY_BYTES + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }
  return names;
}

/**
 * The real type of a whole file, or null when it isn't allowed. Word and Excel files are zip files
 * with known parts inside; one that carries macros (vbaProject.bin) is refused.
 */
export function planMimeType(bytes: Uint8Array): PlanMime | null {
  if (sniffMimeType(bytes) === "application/pdf") return "application/pdf";
  const names = zipNames(bytes);
  if (!names?.includes("[content_types].xml") || names.some((n) => n.endsWith("vbaproject.bin"))) return null;
  if (names.includes("word/document.xml")) return WORD;
  if (names.includes("xl/workbook.xml")) return EXCEL;
  return null;
}

export function planSizeProblem(size: number): string | null {
  if (size <= 0) return "That file is empty.";
  return size > ATTACHMENT_MAX_BYTES ? "That file is bigger than 5 MB." : null;
}

const blank = (v: unknown) => (v === "" || v === null ? undefined : v);
const text = (max: number, message: string) => z.string(message).trim().min(1, message).max(max, `Keep this to ${max} characters or fewer.`);
const grade = z.coerce.number("Choose a grade.").int().min(MIN_GRADE).max(MAX_GRADE);
const term = z.coerce.number("Choose a term.").int().min(1).max(TERMS.length);
const year = z.coerce.number("Enter a year.").int("Enter a year.").min(MIN_YEAR, "Enter a year.").max(MAX_YEAR, "Enter a year.");

/** A plan's details as the form submits them. No term means the whole year. */
export const planSchema = z.object({
  title: text(PLAN_TITLE_MAX, "Enter a name."),
  subject: text(PLAN_SUBJECT_MAX, "Enter a subject."),
  grade: z.preprocess(blank, grade),
  year: z.preprocess(blank, year),
  term: z.preprocess(blank, term.optional()).transform((v) => v ?? null),
  shared: z.preprocess((v) => v === "on" || v === true, z.boolean()),
});
export type PlanDetails = z.infer<typeof planSchema>;

export type PlanFilters = { q: string; grade: number | null; term: number | null; year: number | null; mine: boolean };

/** Filters from the address; anything not understood is left out. */
export function parsePlanFilters(params: Record<string, string | string[] | undefined>): PlanFilters {
  const one = (key: string) => (typeof params[key] === "string" ? blank(params[key]) : undefined);
  const number = (schema: z.ZodType<number>, key: string) => (one(key) === undefined ? null : (schema.safeParse(one(key)).data ?? null));
  return {
    q: String(one("q") ?? "").trim().slice(0, 100),
    grade: number(grade, "grade"),
    term: number(term, "term"),
    year: number(year, "year"),
    mine: one("mine") === "1",
  };
}

export function termLabel(value: number | null): string {
  return value === null ? "Whole year" : `Term ${value}`;
}
