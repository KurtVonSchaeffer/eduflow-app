import { z } from "zod";
import { parseRand } from "@/features/fees/money";
import { amount } from "@/features/fees/schemas";
import { parseIsoDate } from "@/features/incidents/filters";

export const FUNDRAISER_NAME_MAX = 120;
export const HOW_TO_PAY_MAX = 500;
const MAX_LEARNERS = 2000;

/** A fundraiser as the admin form submits it. `today` (YYYY-MM-DD): the last day can't be in the past. */
export function fundraiserSchema(today: string) {
  return z.object({
    name: z.string("Enter a name.").trim().min(1, "Enter a name.").max(FUNDRAISER_NAME_MAX, `Keep this to ${FUNDRAISER_NAME_MAX} characters or fewer.`),
    goal: amount,
    lastDay: z
      .string("Choose a date.")
      .refine((v) => parseIsoDate(v) !== null, { message: "Choose a date.", abort: true })
      .refine((v) => v >= today, "Choose today or a later date."),
    howToPay: z
      .string("Say how to pay.")
      .transform((v) => v.replace(/\r\n?/g, "\n").trim())
      .pipe(z.string().min(1, "Say how to pay.").max(HOW_TO_PAY_MAX, `Keep this to ${HOW_TO_PAY_MAX} characters or fewer.`)),
  });
}

/** What one learner brought, as typed, in cents: blank or 0 is nothing (null). */
export const broughtSchema = z.string().trim().transform((v, ctx) => {
  if (/^(0+([.,]0+)?)?$/.test(v)) return null;
  const cents = parseRand(v);
  if (cents !== null) return cents;
  ctx.addIssue({ code: "custom", message: `"${v}" is not an amount. Enter rand, like 50 or 50.50.` });
  return z.NEVER;
});

export const amountRowsSchema = z.array(z.object({ studentId: z.uuid(), amountCents: broughtSchema })).max(MAX_LEARNERS);
