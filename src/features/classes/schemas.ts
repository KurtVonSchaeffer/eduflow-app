import { z } from "zod";
import { MAX_GRADE, MIN_GRADE } from "./grade";

const blankToUndefined = (v: unknown) => (v === null || (typeof v === "string" && v.trim() === "") ? undefined : v);

export const classSchema = z.object({
  name: z.string().trim().min(1, "Enter a class name.").max(60, "Class name is too long."),
  academicYear: z
    .string()
    .trim()
    .refine((v) => {
      const m = /^(\d{4})-(\d{4})$/.exec(v);
      return !!m && Number(m[2]) === Number(m[1]) + 1;
    }, "Use consecutive years, e.g. 2026-2027."),
  homeroomTeacherId: z.preprocess(blankToUndefined, z.string().uuid("Choose a teacher.").optional()),
  grade: z.preprocess(
    blankToUndefined,
    z.coerce.number("Choose a grade.").int("Choose a grade.").min(MIN_GRADE, "Choose a grade.").max(MAX_GRADE, "Choose a grade.").optional(),
  ),
});
