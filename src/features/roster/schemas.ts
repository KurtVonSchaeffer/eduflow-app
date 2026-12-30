import { z } from "zod";

const blankToUndefined = (v: unknown) =>
  v == null || (typeof v === "string" && v.trim() === "") ? undefined : v;
const today = () => new Date().toISOString().slice(0, 10);

export const studentSchema = z.object({
  firstName: z.string().trim().min(1, "Enter a first name.").max(80, "First name is too long."),
  lastName: z.string().trim().min(1, "Enter a last name.").max(80, "Last name is too long."),
  admissionNumber: z
    .string()
    .trim()
    .min(1, "Enter an admission number.")
    .max(30, "Admission number is too long.")
    .transform((v) => v.toUpperCase()),
  dateOfBirth: z.preprocess(
    blankToUndefined,
    z.iso.date("Enter a valid date.").refine((d) => d <= today(), "Date of birth can't be in the future.").optional(),
  ),
  classId: z.preprocess(blankToUndefined, z.string().uuid("Choose a class.").optional()),
});

export type StudentInput = z.infer<typeof studentSchema>;
