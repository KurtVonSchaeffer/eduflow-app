import { z } from "zod";
import { addDays } from "@/features/attendance/logic";
import { parseIsoDate } from "@/features/incidents/filters";

export const DETENTION_TEXT_MAX = 500;
export const SUPERVISOR_MAX = 120;
/** How far back or ahead a detention can be dated (the database checks the same). */
export const DETENTION_MAX_DAYS = 366;

export const OUTCOMES = { attended: "Attended", missed: "Did not come", cancelled: "Cancelled" } as const;
export type Outcome = keyof typeof OUTCOMES;
const OUTCOME_KEYS = Object.keys(OUTCOMES) as [Outcome, ...Outcome[]];

const text = (max: number) => z.string().trim().max(max, `Keep this to ${max} characters or fewer.`);

/** Giving detention, as the form submits it. `today`: YYYY-MM-DD. */
export function detentionSchema(today: string) {
  return z.object({
    heldOn: z
      .string("Choose a date.")
      .refine((v) => parseIsoDate(v) !== null, { message: "Choose a date.", abort: true })
      .refine((v) => v >= addDays(today, -DETENTION_MAX_DAYS) && v <= addDays(today, DETENTION_MAX_DAYS), "Choose a day within a year of today."),
    reason: text(DETENTION_TEXT_MAX).min(1, "Enter the reason."),
  });
}

/** What happened at a detention. */
export const outcomeSchema = z
  .object({
    outcome: z.enum(OUTCOME_KEYS, "Choose what happened."),
    supervisor: text(SUPERVISOR_MAX).default(""),
    note: text(DETENTION_TEXT_MAX).default(""),
  })
  .refine((v) => v.outcome === "cancelled" || v.supervisor !== "", { path: ["supervisor"], message: "Enter who supervised." });
