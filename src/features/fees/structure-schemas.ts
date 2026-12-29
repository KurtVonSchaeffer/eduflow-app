import { z } from "zod";
import { MAX_GRADE, MIN_GRADE } from "@/features/classes/grade";
import { parseIsoDate } from "@/features/incidents/filters";
import { parseRand } from "./money";

export const ITEM_DESCRIPTION_MAX = 100;
export const TERMS = 4;
export const MAX_PAYMENTS = 12;
const MIN_ITEM_CENTS = 100;

/** How a year's fees are paid. */
export const SCHEDULES = { month: "Every month", term: "Every term", once: "Once a year" } as const;
export type Schedule = keyof typeof SCHEDULES;

/** `count` dates a month apart; a day the month doesn't have becomes its last day. */
export function monthlyDates(first: string, count: number): string[] {
  const [year, month, day] = first.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const lastDay = new Date(Date.UTC(year, month + i, 0)).getUTCDate();
    return new Date(Date.UTC(year, month - 1 + i, Math.min(day, lastDay))).toISOString().slice(0, 10);
  });
}

/** A year's due dates, earliest first. `date1` is the first (or only) one; terms also use `date2` to `date4`. */
export const feeDatesSchema = z
  .object({
    year: z.coerce.number().int().min(2020).max(2100),
    schedule: z.enum(["month", "term", "once"], "Choose how fees are paid."),
    date1: z.string().nullish(),
    date2: z.string().nullish(),
    date3: z.string().nullish(),
    date4: z.string().nullish(),
    payments: z.string().nullish(),
  })
  .transform((v, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    const typed = [v.date1, v.date2, v.date3, v.date4].slice(0, v.schedule === "term" ? TERMS : 1);
    typed.forEach((d, i) => {
      if (!d || parseIsoDate(d) === null) issue(`date${i + 1}`, "Choose a date.");
      else if (!d.startsWith(`${v.year}-`)) issue(`date${i + 1}`, `Choose a date in ${v.year}.`);
      else if (i > 0 && d <= (typed[i - 1] ?? "")) issue(`date${i + 1}`, "This must be after the date before it.");
    });
    if (ctx.issues.length > 0) return z.NEVER;
    if (v.schedule !== "month") return { year: v.year, dueDates: typed as string[] };
    const payments = Number(v.payments);
    if (!Number.isInteger(payments) || payments < 2 || payments > MAX_PAYMENTS) {
      issue("payments", `Choose 2 to ${MAX_PAYMENTS} payments.`);
      return z.NEVER;
    }
    const dueDates = monthlyDates(typed[0] as string, payments);
    if (!dueDates[payments - 1].startsWith(`${v.year}-`)) issue("payments", `The last payment would be after ${v.year}. Choose fewer, or start earlier.`);
    return { year: v.year, dueDates };
  });

export type FeeItemInput = { grade: number | null; amountCents: number };

/** One fee: the same for the whole school (`amount`), or an amount for each grade that pays it (`grade-0` to `grade-12`). */
export const feeItemsSchema = z
  .object({
    description: z.string("Say what this is for.").trim().min(1, "Say what this is for.").max(ITEM_DESCRIPTION_MAX, `Keep this to ${ITEM_DESCRIPTION_MAX} characters or fewer.`),
    who: z.enum(["school", "grades"], "Choose who pays this."),
    paid: z.enum(["parts", "once"], "Choose how this is paid."),
  })
  .catchall(z.unknown())
  .transform((v, ctx) => {
    const fields =
      v.who === "school"
        ? [{ grade: null, name: "amount" }]
        : Array.from({ length: MAX_GRADE - MIN_GRADE + 1 }, (_, i) => ({ grade: MIN_GRADE + i, name: `grade-${MIN_GRADE + i}` }));
    const items: FeeItemInput[] = [];
    let typed = 0;
    for (const { grade, name } of fields) {
      const text = String(v[name] ?? "").trim();
      if (text === "" && grade !== null) continue; // a grade left blank doesn't pay this
      typed++;
      const amountCents = parseRand(text);
      if (amountCents === null || amountCents < MIN_ITEM_CENTS) ctx.addIssue({ code: "custom", path: [name], message: "Enter an amount in rand, like 18000." });
      else items.push({ grade, amountCents });
    }
    if (typed === 0) ctx.addIssue({ code: "custom", path: ["who"], message: "Enter an amount for at least one grade." });
    return { description: v.description, inParts: v.paid === "parts", items };
  });
