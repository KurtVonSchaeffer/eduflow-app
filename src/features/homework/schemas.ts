import { z } from "zod";
import { parseIsoDate } from "@/features/incidents/filters";

export const HOMEWORK_TITLE_MAX = 120;
export const HOMEWORK_DETAILS_MAX = 2000;

/** Homework as the teacher's form submits it. `today` (YYYY-MM-DD): homework can't be due in the past. */
export function homeworkSchema(today: string) {
  return z.object({
    title: z
      .string("Enter what the homework is.")
      .trim()
      .min(1, "Enter what the homework is.")
      .max(HOMEWORK_TITLE_MAX, `Keep this to ${HOMEWORK_TITLE_MAX} characters or fewer.`),
    details: z
      .string()
      .nullish()
      .transform((v) => (v ?? "").replace(/\r\n?/g, "\n").trim())
      .pipe(z.string().max(HOMEWORK_DETAILS_MAX, `Keep the details to ${HOMEWORK_DETAILS_MAX} characters or fewer.`)),
    dueDate: z
      .string("Choose a due date.")
      .refine((v) => parseIsoDate(v) !== null, "Choose a due date.")
      .refine((v) => v >= today, "Choose today or a later date."),
  });
}
