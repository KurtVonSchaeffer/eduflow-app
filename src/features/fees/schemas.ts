import { z } from "zod";
import { AUDIENCES } from "@/features/announcements/schemas";
import { MAX_GRADE, MIN_GRADE } from "@/features/classes/grade";
import { parseIsoDate } from "@/features/incidents/filters";
import { parseRand } from "./money";

export const FEE_DESCRIPTION_MAX = 120;
export const PAYMENT_DETAILS_MAX = 500;

/** What an admin can add to one learner's account. Payments and discounts lower what is owed. */
export const ENTRY_KINDS = { payment: "Payment", charge: "Charge", discount: "Discount" } as const;
export type EntryKind = keyof typeof ENTRY_KINDS;

/** An amount above zero, typed in rand, as cents. */
export const amount = z.string("Enter an amount.").transform((v, ctx) => {
  const cents = parseRand(v);
  if (cents !== null) return cents;
  ctx.addIssue({ code: "custom", message: "Enter an amount in rand, like 1500 or 1500.50." });
  return z.NEVER;
});
const date = z.string("Choose a date.").refine((v) => parseIsoDate(v) !== null, "Choose a date.");
const dueDate = z.string("Choose when it must be paid.").refine((v) => parseIsoDate(v) !== null, "Choose when it must be paid.");
const DUE_TOO_EARLY = "This can't be before the date of the fee.";
const description = z.string("Say what this is for.").trim().max(FEE_DESCRIPTION_MAX, `Keep this to ${FEE_DESCRIPTION_MAX} characters or fewer.`);

export const chargeSchema = z
  .object({
    audience: z.enum(AUDIENCES, "Choose who to charge."),
    grade: z.string().nullish(),
    classId: z.string().nullish(),
    description: description.min(1, "Say what this is for."),
    amount,
    date,
    dueDate,
  })
  .transform((v, ctx) => {
    const grade = v.audience === "grade" && v.grade ? Number(v.grade) : null;
    const classId = v.audience === "class" ? z.uuid().safeParse(v.classId).data ?? null : null;
    if (v.audience === "grade" && (grade === null || !Number.isInteger(grade) || grade < MIN_GRADE || grade > MAX_GRADE)) {
      ctx.addIssue({ code: "custom", path: ["grade"], message: "Choose a grade." });
    }
    if (v.audience === "class" && classId === null) ctx.addIssue({ code: "custom", path: ["classId"], message: "Choose a class." });
    if (v.dueDate < v.date) ctx.addIssue({ code: "custom", path: ["dueDate"], message: DUE_TOO_EARLY });
    return { ...v, grade, classId };
  });

/** One line on a learner's account, signed: above zero is owed, with a due date. A blank description becomes the kind. */
export const entrySchema = z
  .object({ kind: z.enum(["payment", "charge", "discount"], "Choose what to add."), description, amount, date, dueDate: z.string().nullish() })
  .transform((v, ctx) => {
    const due = v.kind === "charge" ? dueDate.safeParse(v.dueDate ?? undefined) : null;
    if (due && !due.success) ctx.addIssue({ code: "custom", path: ["dueDate"], message: due.error.issues[0].message });
    if (due?.success && due.data < v.date) ctx.addIssue({ code: "custom", path: ["dueDate"], message: DUE_TOO_EARLY });
    return {
      amountCents: v.kind === "charge" ? v.amount : -v.amount,
      description: v.description || ENTRY_KINDS[v.kind],
      date: v.date,
      dueDate: due?.data ?? null,
    };
  });

export const paymentDetailsSchema = z
  .string()
  .transform((v) => v.replace(/\r\n?/g, "\n").trim())
  .pipe(z.string().max(PAYMENT_DETAILS_MAX, `Keep this to ${PAYMENT_DETAILS_MAX} characters or fewer.`));
