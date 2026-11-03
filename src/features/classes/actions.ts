"use server";

import { revalidatePath } from "@/lib/revalidate";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { classSchema } from "./schemas";

const NO_PERMISSION = "You do not have permission to do that.";

function parseClass(form: FormData) {
  return classSchema.safeParse({
    name: form.get("name"),
    academicYear: form.get("academicYear"),
    homeroomTeacherId: form.get("homeroomTeacherId"),
    grade: form.get("grade"),
  });
}

function refresh(classId?: string) {
  revalidatePath("/admin/classes");
  if (classId) revalidatePath(`/admin/classes/${classId}`);
  revalidatePath("/teacher", "layout");
}

export async function createClass(
  _prev: ActionResult<{ id: string }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const parsed = parseClass(form);
  if (!parsed.success) return fromZodError(parsed.error);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("classes")
    .insert({
      school_id: caller.school_id!,
      name: parsed.data.name,
      academic_year: parsed.data.academicYear,
      homeroom_teacher_id: parsed.data.homeroomTeacherId ?? null,
      grade: parsed.data.grade ?? null,
    })
    .select("id")
    .single();
  if (error) return fromDbError(error);
  refresh();
  return ok({ id: data.id });
}

export async function updateClass(
  id: string,
  _prev: ActionResult<{ id: string }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const parsed = parseClass(form);
  if (!parsed.success) return fromZodError(parsed.error);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("classes")
    .update({
      name: parsed.data.name,
      academic_year: parsed.data.academicYear,
      homeroom_teacher_id: parsed.data.homeroomTeacherId ?? null,
      grade: parsed.data.grade ?? null,
    })
    .eq("id", id)
    .select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh(id);
  return ok({ id });
}

/** Replace the class's teacher list with `teacherIds` (inserts and deletes only the difference). */
export async function setClassTeachers(classId: string, teacherIds: string[]): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { data: current, error: readError } = await supabase.from("class_teachers").select("teacher_id").eq("class_id", classId);
  if (readError) return fromDbError(readError);
  const have = new Set((current ?? []).map((r) => r.teacher_id));
  const want = new Set(teacherIds);
  const toAdd = [...want].filter((id) => !have.has(id));
  const toRemove = [...have].filter((id) => !want.has(id));
  if (toAdd.length) {
    const { error } = await supabase.from("class_teachers").insert(toAdd.map((teacher_id) => ({ class_id: classId, teacher_id })));
    if (error) return fromDbError(error);
  }
  if (toRemove.length) {
    const { error } = await supabase.from("class_teachers").delete().eq("class_id", classId).in("teacher_id", toRemove);
    if (error) return fromDbError(error);
  }
  refresh(classId);
  return ok(null);
}

export async function assignStudents(classId: string, studentIds: string[]): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  if (studentIds.length === 0) return fail("Select at least one student.");
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("students").update({ class_id: classId }).in("id", studentIds).select("id");
  if (error) return fromDbError(error);
  if ((data?.length ?? 0) !== studentIds.length) return fail(NO_PERMISSION);
  refresh(classId);
  revalidatePath("/admin/students", "layout");
  return ok(null);
}

/** Restores an archived class (the database allows nothing else on an archived class). */
export async function unarchiveClass(classId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("classes").update({ archived_at: null }).eq("id", classId).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh(classId);
  revalidatePath("/admin", "layout");
  return ok(null);
}

export async function removeStudentFromClass(studentId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("students").update({ class_id: null }).eq("id", studentId).select("id, class_id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  refresh();
  revalidatePath("/admin/students", "layout");
  return ok(null);
}
