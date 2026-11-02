"use server";

import { refresh, revalidatePath } from "next/cache";
import { after } from "next/server";
import { sendIncidentAlerts } from "@/features/notifications/send-incident-alerts";
import { sendStaffAlerts } from "@/features/notifications/send-staff-alerts";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionFailure, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { approveSchema, incidentSchema, rejectSchema, type IncidentInput } from "./schemas";

const NO_PERMISSION = "You do not have permission to do that.";

function fields(form: FormData) {
  return {
    studentId: form.get("studentId"),
    type: form.get("type"),
    observationTypeId: form.get("observationTypeId") ?? "",
    severity: form.get("severity"),
    title: form.get("title"),
    description: form.get("description"),
    occurredAt: form.get("occurredAt"),
  };
}

type SupabaseClient = Awaited<ReturnType<typeof createServerSupabase>>;

/**
 * The category to save: an observation type's own category (the client's `type` is only a
 * hint), or the chosen category when there is no type. The database checks the pair again.
 */
async function resolveCategory(
  supabase: SupabaseClient,
  v: { type: IncidentInput["type"]; observationTypeId: string | null },
): Promise<IncidentInput["type"] | ActionFailure> {
  if (!v.observationTypeId) return v.type;
  const { data } = await supabase
    .from("observation_types")
    .select("category")
    .eq("id", v.observationTypeId)
    .maybeSingle();
  if (!data) return fail("Please check the highlighted fields.", { observationTypeId: ["Choose a type."] });
  return data.category;
}

/** Observation-type rules broken in the database (wrong phase, switched off, mismatched category) point at the Type field. */
function incidentDbError(error: { code?: string; message: string }) {
  if (error.code === "P0001" && error.message.includes("observation type")) {
    return fail("Please check the highlighted fields.", {
      observationTypeId: ["That type can't be used for this learner. Choose another."],
    });
  }
  return fromDbError(error);
}

/** Purge cached incident pages, and refresh the caller's current page (revalidatePath alone sometimes left it stale in production). */
function revalidateIncidents(id?: string) {
  revalidatePath("/teacher", "layout");
  revalidatePath("/admin/incidents", "layout");
  if (id) revalidatePath(`/teacher/incidents/${id}`);
  refresh();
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
  const type = await resolveCategory(supabase, v);
  if (isActionFailure(type)) return type;
  const { data, error } = await supabase
    .from("incidents")
    .insert({
      school_id: caller.school_id!,
      student_id: v.studentId,
      reported_by: caller.id,
      type,
      observation_type_id: v.observationTypeId,
      severity: v.severity,
      title: v.title,
      description: v.description,
      occurred_at: v.occurredAt,
    })
    .select("id")
    .single();
  if (error) return incidentDbError(error);
  revalidateIncidents();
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
  const type = await resolveCategory(supabase, v);
  if (isActionFailure(type)) return type;
  const { data, error } = await supabase
    .from("incidents")
    .update({
      type,
      observation_type_id: v.observationTypeId,
      severity: v.severity,
      title: v.title,
      description: v.description,
      occurred_at: v.occurredAt,
    })
    .eq("id", id)
    .select("id");
  if (error) return incidentDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  revalidateIncidents(id);
  return ok({ id });
}

async function setStatus(id: string, status: "submitted" | "draft"): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher");
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("incidents").update({ status }).eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  revalidateIncidents(id);
  return ok(null);
}

/** Draft → submitted (first submit, or a resubmit after changes were requested). Emails the school's admins. */
export async function submitIncident(id: string): Promise<ActionResult<null>> {
  const result = await setStatus(id, "submitted");
  if (result.ok) after(() => sendStaffAlerts(id, "submitted"));
  return result;
}

/** Rejected → draft so the teacher can address the review note. */
export async function reopenIncident(id: string): Promise<ActionResult<null>> {
  return setStatus(id, "draft");
}

async function review(id: string, patch: { status: "approved" | "rejected" | "withdrawn"; parent_summary?: string; review_note?: string }) {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  // reviewed_by / reviewed_at are set by the incidents_guard trigger, which also enforces the transition.
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("incidents").update(patch).eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  revalidateIncidents(id);
  revalidatePath(`/admin/incidents/${id}`);
  revalidatePath("/admin/dashboard");
  revalidatePath("/parent", "layout");
  return ok(null);
}

export async function approveIncident(id: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const parsed = approveSchema.safeParse({ parentSummary: form.get("parentSummary") });
  if (!parsed.success) return fromZodError(parsed.error);
  const result = await review(id, { status: "approved", parent_summary: parsed.data.parentSummary });
  // The approval has committed; email parents and the reporting teacher once the response is sent.
  if (result.ok) {
    after(() => sendIncidentAlerts(id));
    after(() => sendStaffAlerts(id, "approved"));
  }
  return result;
}

export async function rejectIncident(id: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const parsed = rejectSchema.safeParse({ reviewNote: form.get("reviewNote") });
  if (!parsed.success) return fromZodError(parsed.error);
  const result = await review(id, { status: "rejected", review_note: parsed.data.reviewNote });
  // "Changes requested": tell the reporting teacher once the response is sent.
  if (result.ok) after(() => sendStaffAlerts(id, "changes_requested"));
  return result;
}

export async function withdrawIncident(id: string): Promise<ActionResult<null>> {
  return review(id, { status: "withdrawn" });
}
