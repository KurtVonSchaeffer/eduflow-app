import { z } from "zod";
import { parseIsoDate } from "@/features/incidents/filters";
import { ASSESSMENT_TITLE_MAX, COMMENT_MAX, OUT_OF_MAX, SUBJECT_MAX } from "./logic";

const MAX_LEARNERS = 2000;
const text = (message: string, max: number) => z.string(message).trim().min(1, message).max(max, `Keep this to ${max} characters or fewer.`);

export const termSchema = z.coerce.number("Choose a term.").int("Choose a term.").min(1, "Choose a term.").max(4, "Choose a term.");

export const assessmentSchema = z.object({
  subject: text("Enter the subject.", SUBJECT_MAX),
  title: text("Enter what was assessed.", ASSESSMENT_TITLE_MAX),
  term: termSchema,
  outOf: z
    .string("Enter the total.")
    .trim()
    .regex(/^\d+$/, "Enter a whole number.")
    .transform(Number)
    .pipe(z.number().min(1, "Enter 1 or more.").max(OUT_OF_MAX, `Enter ${OUT_OF_MAX} or less.`)),
  date: z.string("Choose a date.").refine((v) => parseIsoDate(v) !== null, "Choose a date."),
});

/** One learner's mark as typed: blank is no mark; a comma works as the decimal point. */
export const markSchema = z
  .string()
  .trim()
  .regex(/^(\d{1,4}([.,]\d)?)?$/, "Marks are numbers, with at most one decimal.")
  .transform((v) => (v === "" ? null : Number(v.replace(",", "."))));

export const markRowsSchema = z.array(z.object({ studentId: z.uuid(), mark: markSchema })).max(MAX_LEARNERS);

export const commentRowsSchema = z
  .array(
    z.object({
      studentId: z.uuid(),
      comment: z.string().transform((v) => v.replace(/\r\n?/g, "\n").trim()).pipe(z.string().max(COMMENT_MAX, `Keep comments to ${COMMENT_MAX} characters or fewer.`)),
    }),
  )
  .max(MAX_LEARNERS);

/** Reads fields named `<prefix><learner id>` into rows. */
export function learnerFields(form: FormData, prefix: string): { studentId: string; value: string }[] {
  return [...form.entries()]
    .filter(([name]) => name.startsWith(prefix))
    .map(([name, value]) => ({ studentId: name.slice(prefix.length), value: String(value) }));
}
