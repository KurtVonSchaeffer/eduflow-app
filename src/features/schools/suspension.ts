import { z } from "zod";
import { parseIsoDate } from "@/features/incidents/filters";

/** How long a school is warned before it becomes view-only, unless the super-admin picks another day. */
export const WARNING_DAYS = 14;
/** The same words the database uses (school_writable). */
export const VIEW_ONLY = "Your school is view-only at the moment, so nothing can be added or changed.";

/** `today` (YYYY-MM-DD): a school can become view-only today at the earliest. */
export function readOnlyFromSchema(today: string) {
  return z
    .string("Choose a date.")
    .refine((v) => parseIsoDate(v) !== null, { message: "Choose a date.", abort: true })
    .refine((v) => v >= today, "Choose today or a later date.");
}

export function isViewOnly(readOnlyFrom: string | null, today: string): boolean {
  return readOnlyFrom !== null && readOnlyFrom <= today;
}
