import { z } from "zod";
import { addDays } from "@/features/attendance/logic";
import { parseIsoDate } from "@/features/incidents/filters";

export const REASON_MAX = 200;
export const ABSENCE_MAX_DAYS_AHEAD = 90;
export const ABSENCE_MAX_LENGTH_DAYS = 30;

const date = (message: string) => z.string(message).refine((v) => parseIsoDate(v) !== null, message);

/** An absence as the parent's form submits it. `today` (YYYY-MM-DD): only today or later can be reported. */
export function absenceSchema(today: string) {
  return z
    .object({
      fromDate: date("Choose the first day.")
        .refine((v) => v >= today, "Choose today or a later day.")
        .refine((v) => v <= addDays(today, ABSENCE_MAX_DAYS_AHEAD), `Choose a day in the next ${ABSENCE_MAX_DAYS_AHEAD} days.`),
      toDate: date("Choose the last day."),
      reason: z.string("Give a reason.").trim().max(REASON_MAX, `Keep this to ${REASON_MAX} characters or fewer.`),
    })
    .refine((v) => v.toDate >= v.fromDate, { path: ["toDate"], message: "Choose the same day or a later one." })
    .refine((v) => parseIsoDate(v.fromDate) === null || v.toDate <= addDays(v.fromDate, ABSENCE_MAX_LENGTH_DAYS), {
      path: ["toDate"],
      message: `For more than ${ABSENCE_MAX_LENGTH_DAYS} days, please contact the school.`,
    });
}
