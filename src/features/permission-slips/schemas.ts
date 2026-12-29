import { z } from "zod";
import { AUDIENCES } from "@/features/announcements/schemas";
import { MAX_GRADE, MIN_GRADE } from "@/features/classes/grade";
import { parseIsoDate } from "@/features/incidents/filters";

export const SLIP_TITLE_MAX = 120;
export const SLIP_DETAILS_MAX = 2000;

const blank = (v: unknown) => (v === "" || v === null ? undefined : v);
const day = z.string("Choose a date.").refine((v) => parseIsoDate(v) !== null, { message: "Choose a date.", abort: true });

/** A permission slip as staff submit it. `today` (YYYY-MM-DD): parents need at least today to answer. */
export function slipSchema(today: string) {
  return z
    .object({
      title: z.string("Enter a name.").trim().min(1, "Enter a name.").max(SLIP_TITLE_MAX, `Keep this to ${SLIP_TITLE_MAX} characters or fewer.`),
      details: z
        .string("Say what parents are agreeing to.")
        .transform((v) => v.replace(/\r\n?/g, "\n").trim())
        .pipe(z.string().min(1, "Say what parents are agreeing to.").max(SLIP_DETAILS_MAX, `Keep this to ${SLIP_DETAILS_MAX} characters or fewer.`)),
      onDate: day,
      answerBy: day.refine((v) => v >= today, "Choose today or a later date."),
      audience: z.enum(AUDIENCES, "Choose who this is for."),
      grade: z.preprocess(blank, z.coerce.number("Choose a grade.").int().min(MIN_GRADE).max(MAX_GRADE).optional()),
      classId: z.preprocess(blank, z.uuid("Choose a class.").optional()),
    })
    .superRefine((v, ctx) => {
      const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
      if (v.audience === "grade" && v.grade === undefined) issue("grade", "Choose a grade.");
      if (v.audience === "class" && !v.classId) issue("classId", "Choose a class.");
      if (v.answerBy > v.onDate) issue("answerBy", "Choose the day itself or an earlier one.");
    })
    .transform((v) => ({
      ...v,
      grade: v.audience === "grade" ? (v.grade ?? null) : null,
      classId: v.audience === "class" ? (v.classId ?? null) : null,
    }));
}
