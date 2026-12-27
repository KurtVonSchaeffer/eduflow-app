import { z } from "zod";
import { AUDIENCES } from "@/features/announcements/schemas";
import { addDays } from "@/features/attendance/logic";
import { MAX_GRADE, MIN_GRADE } from "@/features/classes/grade";
import { parseIsoDate } from "@/features/incidents/filters";

export const EVENT_TITLE_MAX = 120;
export const EVENT_DETAILS_MAX = 1000;
const EVENT_MAX_DAYS = 366;

const blank = (v: unknown) => (v === "" || v === null ? undefined : v);

/** A calendar event as the admin form submits it. A blank last day means it ends the day it starts. */
export const eventSchema = z
  .object({
    title: z.string("Enter a name.").trim().min(1, "Enter a name.").max(EVENT_TITLE_MAX, `Keep this to ${EVENT_TITLE_MAX} characters or fewer.`),
    details: z
      .string()
      .nullish()
      .transform((v) => (v ?? "").replace(/\r\n?/g, "\n").trim())
      .pipe(z.string().max(EVENT_DETAILS_MAX, `Keep the details to ${EVENT_DETAILS_MAX} characters or fewer.`)),
    startsOn: z.string("Choose a date.").refine((v) => parseIsoDate(v) !== null, "Choose a date."),
    endsOn: z.preprocess(blank, z.string().refine((v) => parseIsoDate(v) !== null, "Choose a date.").optional()),
    startTime: z.preprocess(blank, z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a time.").optional()),
    audience: z.enum(AUDIENCES, "Choose who should see this."),
    grade: z.preprocess(blank, z.coerce.number("Choose a grade.").int().min(MIN_GRADE).max(MAX_GRADE).optional()),
    classId: z.preprocess(blank, z.uuid("Choose a class.").optional()),
  })
  .superRefine((v, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });
    if (v.audience === "grade" && v.grade === undefined) issue("grade", "Choose a grade.");
    if (v.audience === "class" && !v.classId) issue("classId", "Choose a class.");
    if (v.endsOn && v.endsOn < v.startsOn) issue("endsOn", "Choose the same day or a later one.");
    else if (v.endsOn && parseIsoDate(v.startsOn) && v.endsOn > addDays(v.startsOn, EVENT_MAX_DAYS)) issue("endsOn", "Choose a day within a year of the first.");
  })
  .transform((v) => ({
    ...v,
    endsOn: v.endsOn ?? v.startsOn,
    startTime: v.startTime ?? null,
    grade: v.audience === "grade" ? (v.grade ?? null) : null,
    classId: v.audience === "class" ? (v.classId ?? null) : null,
  }));
