import { z } from "zod";

export const LEARNER_BANDS = ["under_200", "200_500", "500_1000", "over_1000"] as const;
export type LearnerBand = (typeof LEARNER_BANDS)[number];
export const LEARNER_BAND_LABEL: Record<LearnerBand, string> = {
  under_200: "Under 200",
  "200_500": "200–500",
  "500_1000": "500–1,000",
  over_1000: "1,000+",
};

const blankToUndefined = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const demoRequestSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your name.").max(100, "Name is too long."),
  role: z.string().trim().min(2, "Enter your role.").max(80, "Role is too long."),
  schoolName: z.string().trim().min(2, "Enter your school's name.").max(150, "School name is too long."),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  phone: z.preprocess(blankToUndefined, z.string().trim().regex(/^[+0-9 ()-]{7,20}$/, "Enter a valid phone number.").optional()),
  learnerBand: z.enum(LEARNER_BANDS, { message: "Choose the number of learners." }),
  message: z.preprocess(blankToUndefined, z.string().trim().max(2000, "Please keep your message under 2,000 characters.").optional()),
  consent: z.literal("on", { message: "Please agree so we can contact you." }),
});

export type DemoRequestInput = z.infer<typeof demoRequestSchema>;

/** Name of the hidden trap field: deliberately not a name browsers or extensions autofill. */
export const HONEYPOT_FIELD = "hp_field";

/** Bots fill the hidden trap field; people never see it. */
export function isHoneypotFilled(form: FormData): boolean {
  const v = form.get(HONEYPOT_FIELD);
  return typeof v === "string" && v.trim() !== "";
}
