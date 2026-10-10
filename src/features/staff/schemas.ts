import { z } from "zod";

export const inviteStaffSchema = z.object({
  fullName: z.string().trim().min(2, "Enter the staff member's name.").max(100, "Name is too long."),
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  role: z.enum(["teacher", "admin"], { message: "Choose a role." }),
  schoolId: z.string().uuid().optional(),
});
