"use server";

import { revalidatePath } from "@/lib/revalidate";
import { fail, fromDbError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { buildRolloverPayload, parseTargets, type RolloverTarget } from "./logic";
import { listActiveClassesForRollover } from "./queries";

export type RolloverResult = {
  academicYear: string;
  classesCreated: number;
  learnersMoved: number;
  learnersWithdrawn: number;
  classesArchived: number;
};

/** Re-checks the choices against the school's current classes, then rolls over in one transaction. */
export async function confirmRollover(academicYear: string, input: RolloverTarget[]): Promise<ActionResult<RolloverResult>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const targets = parseTargets(input);
  if (typeof academicYear !== "string" || !targets) return fail("Something went wrong. Please try again.");

  const classes = await listActiveClassesForRollover();
  const built = buildRolloverPayload(academicYear, classes, targets);
  if (!built.ok) {
    const first = built.errors[""] ?? Object.values(built.errors)[0];
    return fail(`Nothing was changed. ${first}`);
  }

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("rollover_year", { payload: built.payload });
  if (error) {
    if (error.code === "22023") return fail(`Nothing was changed: ${error.message}.`);
    return fromDbError(error);
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/teacher", "layout");
  revalidatePath("/parent", "layout");
  const counts = (data ?? {}) as {
    academic_year?: string;
    classes_created?: number;
    learners_moved?: number;
    learners_withdrawn?: number;
    classes_archived?: number;
  };
  return ok({
    academicYear: counts.academic_year ?? built.payload.academic_year,
    classesCreated: counts.classes_created ?? 0,
    learnersMoved: counts.learners_moved ?? 0,
    learnersWithdrawn: counts.learners_withdrawn ?? 0,
    classesArchived: counts.classes_archived ?? 0,
  });
}
