import { z } from "zod";
import { MAX_GRADE, MIN_GRADE } from "@/features/classes/grade";

export const TITLE_MAX = 120;
export const BODY_MAX = 2000;
export const AUDIENCES = ["school", "grade", "class"] as const;
export type Audience = (typeof AUDIENCES)[number];

const blankToUndefined = (v: unknown) => (v === null || (typeof v === "string" && v.trim() === "") ? undefined : v);
/** Textareas submit CRLF; count and store plain LF line breaks. */
const normaliseNewlines = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n") : v);

/**
 * An announcement as the admin form submits it. Output always carries both targets,
 * with the one that doesn't apply to the audience set to null (matches the
 * announcements_audience_target check constraint).
 */
export const announcementSchema = z
  .object({
    title: z.string("Enter a title.").trim().min(1, "Enter a title.").max(TITLE_MAX, `Keep the title to ${TITLE_MAX} characters or fewer.`),
    body: z.preprocess(
      normaliseNewlines,
      z.string("Write the announcement.").trim().min(1, "Write the announcement.").max(BODY_MAX, `Keep the announcement to ${BODY_MAX} characters or fewer.`),
    ),
    audience: z.enum(AUDIENCES, "Choose who should see this."),
    grade: z.preprocess(
      blankToUndefined,
      z.coerce.number("Choose a grade.").int("Choose a grade.").min(MIN_GRADE, "Choose a grade.").max(MAX_GRADE, "Choose a grade.").optional(),
    ),
    classId: z.preprocess(blankToUndefined, z.string().uuid("Choose a class.").optional()),
    pinned: z.boolean().default(false),
    emailParents: z.boolean().default(false),
  })
  .superRefine((v, ctx) => {
    if (v.audience === "grade" && v.grade === undefined) ctx.addIssue({ code: "custom", path: ["grade"], message: "Choose a grade." });
    if (v.audience === "class" && v.classId === undefined) ctx.addIssue({ code: "custom", path: ["classId"], message: "Choose a class." });
  })
  .transform((v) => ({
    title: v.title,
    body: v.body,
    audience: v.audience,
    grade: v.audience === "grade" ? (v.grade ?? null) : null,
    classId: v.audience === "class" ? (v.classId ?? null) : null,
    pinned: v.pinned,
    emailParents: v.emailParents,
  }));

export type AnnouncementInput = z.output<typeof announcementSchema>;

/** Reads the admin form (checkboxes send "on" when ticked and nothing when not). */
export function parseAnnouncementForm(form: FormData) {
  return announcementSchema.safeParse({
    title: form.get("title"),
    body: form.get("body"),
    audience: form.get("audience"),
    grade: form.get("grade"),
    classId: form.get("classId"),
    pinned: form.get("pinned") === "on",
    emailParents: form.get("emailParents") === "on",
  });
}
