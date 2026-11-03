"use server";

import { revalidatePath } from "@/lib/revalidate";
import { after } from "next/server";
import { z } from "zod";
import { fail, fromDbError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { parseIsoDate } from "@/features/incidents/filters";
import { NOTE_MAX, REGISTER_MAX_ROWS, registerPayload, sastToday } from "./logic";
import { sendAbsenceAlerts } from "./send-absence-alerts";

const rowsSchema = z
  .array(
    z.object({
      studentId: z.uuid(),
      status: z.enum(["present", "absent", "late", "excused"]),
      note: z.string().trim().max(NOTE_MAX, `Notes can be up to ${NOTE_MAX} characters.`).default(""),
    }),
  )
  .min(1, "The register has no learners.")
  .max(REGISTER_MAX_ROWS);

export type SaveRegisterState = ActionResult<{ savedAt: string; absent: number }>;

/**
 * Saves a whole register in one call to save_register (which checks the caller, the date and
 * the class list). Parents of learners newly marked absent today may get an email afterwards.
 */
export async function saveRegister(_prev: SaveRegisterState | null, form: FormData): Promise<SaveRegisterState> {
  const caller = await requireActionRole("teacher", "admin");
  if (isActionFailure(caller)) return caller;

  const classId = String(form.get("classId") ?? "");
  const date = parseIsoDate(String(form.get("date") ?? ""));
  if (!z.uuid().safeParse(classId).success || !date) return fail("That register could not be found.");

  let raw: unknown;
  try {
    raw = JSON.parse(String(form.get("rows") ?? "[]"));
  } catch {
    return fail("The register could not be read. Reload the page and try again.");
  }
  const parsed = rowsSchema.safeParse(raw);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "Please check the register.");

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("save_register", {
    p_class: classId,
    p_date: date,
    p_rows: registerPayload(parsed.data),
  });
  if (error) return fromDbError(error);

  const newlyAbsent = data ?? [];
  if (newlyAbsent.length > 0 && date === sastToday(new Date())) {
    after(() => sendAbsenceAlerts(classId, date, newlyAbsent));
  }

  revalidatePath(`/teacher/classes/${classId}`, "layout");
  revalidatePath("/teacher/dashboard");
  revalidatePath("/admin/attendance", "layout");
  revalidatePath("/parent", "layout");
  return ok({ savedAt: new Date().toISOString(), absent: parsed.data.filter((r) => r.status === "absent").length });
}
