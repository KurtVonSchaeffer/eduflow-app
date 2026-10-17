"use server";

import { revalidatePath } from "next/cache";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { incidentSchema } from "./schemas";

const NO_PERMISSION = "You do not have permission to do that.";

function fields(form: FormData) {
  return {
    studentId: form.get("studentId"),
    type: form.get("type"),
    severity: form.get("severity"),
    title: form.get("title"),
    description: form.get("description"),
    occurredAt: form.get("occurredAt"),
  };
}

function refresh(id?: string) {
  revalidatePath("/teacher", "layout");
  revalidatePath("/admin/incidents", "layout");
  if (id) revalidatePath(`/teacher/incidents/${id}`);
}

/** New incidents always start as drafts reported by the caller (enforced by the incidents_guard trigger). */
export async function createIncident(
  _prev: ActionResult<{ id: string }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string }>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  const parsed = incidentSchema.safeParse(fields(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const v = parsed.data;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("incidents")
    .insert({
      school_id: caller.school_id!,
      student_id: v.studentId,
      reported_by: caller.id,
      type: v.type,
      severity: v.severity,
      title: v.title,
      description: v.description,
      occurred_at: v.occurredAt,
    })
    .select("id")
    .single();
  if (error) return fromDbError(error);
  refresh();
  return ok({ id: data.id });
}

export async function updateIncident(
  id: string,
  _prev: ActionResult<{ id: string }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string }>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  const parsed = incidentSchema.omit({ studentId: true }).safeParse(fields(form));
  if (!parsed.success) return fromZodError(parsed.error);
  const v = parsed.data;

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("incidents")
    .update({ type: v.type, severity: v.severity, title: v.title, description: v.description, occurred_at: v.occurredAt })
    .eq("id", id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh(id);
  return ok({ id });
}

async function setStatus(id: string, status: "submitted" | "draft"): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("incidents").update({ status }).eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh(id);
  return ok(null);
}

export async function submitIncident(id: string): Promise<ActionResult<null>> {
  return setStatus(id, "submitted");
}

/** Rejected → draft so the teacher can address the review note. */
export async function reopenIncident(id: string): Promise<ActionResult<null>> {
  return setStatus(id, "draft");
}
