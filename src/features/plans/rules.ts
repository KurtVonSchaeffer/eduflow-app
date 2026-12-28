/** What a learning plan's file may be: PDF, Word or Excel, told by its contents and never by its name. */
import { z } from "zod";
import { ATTACHMENT_MAX_BYTES, sniffMimeType } from "@/features/attachments/rules";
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

/**
 * The real type of a whole file, or null when it isn't allowed. Word and Excel files are zip files
 * that list their parts by name; one that carries macros (vbaProject.bin) is refused.
 */
export function planMimeType(bytes: Uint8Array): PlanMime | null {
  if (sniffMimeType(bytes) === "application/pdf") return "application/pdf";
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (!isZip) return null;
  const text = new TextDecoder("latin1").decode(bytes);
  if (text.includes("vbaProject.bin")) return null;
  if (text.includes("word/document.xml")) return WORD;
  if (text.includes("xl/workbook.xml")) return EXCEL;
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
