import { z } from "zod";

export const INCIDENT_TYPES = ["behavioural", "academic", "health", "positive", "other"] as const;
export const INCIDENT_SEVERITIES = ["low", "medium", "high"] as const;

const FIVE_MINUTES = 5 * 60_000;
const ONE_YEAR = 365 * 86_400_000;

export const incidentSchema = z.object({
  studentId: z.string().uuid("Choose a student."),
  type: z.enum(INCIDENT_TYPES, { message: "Choose a type." }),
  /** The school's observation type, when the learner's phase has any; blank means none. */
  observationTypeId: z
    .union([z.literal(""), z.string().uuid("Choose a type.")])
    .optional()
    .transform((v) => v || null),
  severity: z.enum(INCIDENT_SEVERITIES, { message: "Choose a severity." }),
  title: z.string().trim().min(3, "Give it a short title (3+ characters).").max(120, "Title is too long."),
  description: z.string().trim().min(10, "Describe what happened (10+ characters).").max(5000, "Description is too long."),
  occurredAt: z.iso
    .datetime({ offset: true, message: "Enter when it happened." })
    .refine((v) => new Date(v).getTime() <= Date.now() + FIVE_MINUTES, "That time is in the future.")
    .refine((v) => new Date(v).getTime() >= Date.now() - ONE_YEAR, "That is more than a year ago."),
});

export type IncidentInput = z.infer<typeof incidentSchema>;

export const approveSchema = z.object({
  parentSummary: z
    .string()
    .trim()
    .min(10, "Write the summary parents will see (10+ characters).")
    .max(2000, "Summary is too long."),
});

export const rejectSchema = z.object({
  reviewNote: z.string().trim().min(5, "Tell the teacher what to change (5+ characters).").max(2000, "Note is too long."),
});
