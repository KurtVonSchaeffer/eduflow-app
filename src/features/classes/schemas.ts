import { z } from "zod";

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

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
});
