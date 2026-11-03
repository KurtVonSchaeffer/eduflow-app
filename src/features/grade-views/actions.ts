"use server";

import { revalidatePath } from "@/lib/revalidate";
import { z } from "zod";
import { MAX_GRADE, MIN_GRADE } from "@/features/classes/grade";
import { INCIDENT_TYPES } from "@/features/incidents/schemas";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { moveInOrder, TYPE_LABEL_MAX, validatePhases } from "./logic";

const NO_PERMISSION = "You do not have permission to do that.";
const SAME_LABEL = "There is already a type with that name in this phase.";

async function adminOfSchool() {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (!caller.school_id) return fail(NO_PERMISSION);
  return caller as typeof caller & { school_id: string };
}

function refreshSettings() {
  revalidatePath("/admin/settings");
  revalidatePath("/teacher/incidents/new");
}

const gradeField = z
  .string({ message: "Choose a grade." })
  .regex(/^\d{1,2}$/, "Choose a grade.")
  .transform(Number)
  .pipe(z.number().int().min(MIN_GRADE, "Choose a grade.").max(MAX_GRADE, "Choose a grade."));

// ---------------------------------------------------------------------------
// Phases
// ---------------------------------------------------------------------------

/** Saves every phase of the school at once (ranges may cross while saving; the database checks the result). */
export async function updatePhases(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await adminOfSchool();
  if (isActionFailure(caller)) return caller;

  const count = Math.min(Number(form.get("count")) || 0, 20);
  const phases = Array.from({ length: count }, (_, i) => ({
    id: String(form.get(`phases.${i}.id`) ?? ""),
    name: String(form.get(`phases.${i}.name`) ?? ""),
    minGrade: Number(form.get(`phases.${i}.minGrade`)),
    maxGrade: Number(form.get(`phases.${i}.maxGrade`)),
    guidance: String(form.get(`phases.${i}.guidance`) ?? ""),
  }));
  if (phases.length === 0) return fail("There are no phases to save.");
  const errors = validatePhases(phases);
  if (Object.keys(errors).length > 0) return fail("Please check the highlighted fields.", errors);

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("update_school_phases", {
    payload: phases.map((p) => ({
      id: p.id,
      name: p.name.trim(),
      min_grade: p.minGrade,
      max_grade: p.maxGrade,
      parent_wording_guidance: p.guidance.trim(),
    })),
  });
  if (error) return fromDbError(error);
  refreshSettings();
  revalidatePath("/admin/incidents", "layout");
  return ok(null);
}

// ---------------------------------------------------------------------------
// Observation types
// ---------------------------------------------------------------------------

const labelField = z
  .string()
  .trim()
  .min(1, "Give the type a name.")
  .max(TYPE_LABEL_MAX, `Keep the name to ${TYPE_LABEL_MAX} characters.`);

const newTypeSchema = z.object({
  label: labelField,
  category: z.enum(INCIDENT_TYPES, { message: "Choose a category." }),
  phaseId: z.union([z.literal(""), z.string().uuid("Choose a phase.")]),
});

function typeDbError(err: { code?: string; message: string }) {
  return err.code === "23505" ? fail(SAME_LABEL) : fromDbError(err);
}

export async function addObservationType(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await adminOfSchool();
  if (isActionFailure(caller)) return caller;
  const parsed = newTypeSchema.safeParse({ label: form.get("label"), category: form.get("category"), phaseId: form.get("phaseId") ?? "" });
  if (!parsed.success) return fromZodError(parsed.error);
  const phaseId = parsed.data.phaseId || null;

  const supabase = await createServerSupabase();
  let last = supabase.from("observation_types").select("position").order("position", { ascending: false }).limit(1);
  last = phaseId ? last.eq("phase_id", phaseId) : last.is("phase_id", null);
  const { data: top } = await last.maybeSingle();

  const { error } = await supabase.from("observation_types").insert({
    school_id: caller.school_id,
    phase_id: phaseId,
    label: parsed.data.label,
    category: parsed.data.category,
    position: (top?.position ?? 0) + 1,
  });
  if (error) return typeDbError(error);
  refreshSettings();
  return ok(null);
}

export async function renameObservationType(id: string, _prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await adminOfSchool();
  if (isActionFailure(caller)) return caller;
  const parsed = z.object({ label: labelField }).safeParse({ label: form.get("label") });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("observation_types").update({ label: parsed.data.label }).eq("id", id).select("id");
  if (error) return typeDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refreshSettings();
  return ok(null);
}

export async function setObservationTypeActive(id: string, active: boolean): Promise<ActionResult<null>> {
  const caller = await adminOfSchool();
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("observation_types").update({ active }).eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refreshSettings();
  return ok(null);
}

/** Moves a type one place up or down within its phase group and renumbers the group. */
export async function moveObservationType(id: string, direction: "up" | "down"): Promise<ActionResult<null>> {
  const caller = await adminOfSchool();
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { data: target } = await supabase.from("observation_types").select("phase_id").eq("id", id).maybeSingle();
  if (!target) return fail(NO_PERMISSION);

  let group = supabase.from("observation_types").select("id").order("position").order("label");
  group = target.phase_id ? group.eq("phase_id", target.phase_id) : group.is("phase_id", null);
  const { data: rows, error } = await group;
  if (error) return fromDbError(error);
  const order = moveInOrder((rows ?? []).map((r) => r.id), id, direction);

  for (const [i, typeId] of order.entries()) {
    const { error: e } = await supabase.from("observation_types").update({ position: i + 1 }).eq("id", typeId);
    if (e) return fromDbError(e);
  }
  refreshSettings();
  return ok(null);
}

// ---------------------------------------------------------------------------
// Grade heads
// ---------------------------------------------------------------------------

const gradeHeadSchema = z.object({ profileId: z.string().uuid("Choose a teacher."), grade: gradeField });

function refreshGradeHeads() {
  revalidatePath("/admin/staff");
  revalidatePath("/teacher", "layout");
}

export async function addGradeHead(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const caller = await adminOfSchool();
  if (isActionFailure(caller)) return caller;
  const parsed = gradeHeadSchema.safeParse({ profileId: form.get("profileId"), grade: form.get("grade") });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("grade_heads")
    .insert({ school_id: caller.school_id, profile_id: parsed.data.profileId, grade: parsed.data.grade });
  if (error) return error.code === "23505" ? fail("That teacher already heads that grade.") : fromDbError(error);
  refreshGradeHeads();
  return ok(null);
}

export async function removeGradeHead(profileId: string, grade: number): Promise<ActionResult<null>> {
  const caller = await adminOfSchool();
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("grade_heads")
    .delete()
    .eq("profile_id", profileId)
    .eq("grade", grade)
    .select("profile_id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refreshGradeHeads();
  return ok(null);
}
