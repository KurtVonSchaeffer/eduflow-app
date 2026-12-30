"use server";

import { revalidatePath } from "@/lib/revalidate";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { studentSchema } from "./schemas";

function parseStudent(form: FormData) {
  return studentSchema.safeParse({
    firstName: form.get("firstName"),
    lastName: form.get("lastName"),
    admissionNumber: form.get("admissionNumber"),
    dateOfBirth: form.get("dateOfBirth"),
    classId: form.get("classId"),
  });
}

function toRow(v: ReturnType<typeof studentSchema.parse>) {
  return {
    first_name: v.firstName,
    last_name: v.lastName,
    admission_number: v.admissionNumber,
    date_of_birth: v.dateOfBirth ?? null,
    class_id: v.classId ?? null,
  };
}

export async function createStudent(
  _prev: ActionResult<{ id: string }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const parsed = parseStudent(form);
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("students")
    .insert({ ...toRow(parsed.data), date_of_birth: null, school_id: caller.school_id! })
    .select("id")
    .single();
  if (error) return fromDbError(error);
  revalidatePath("/admin/students");
  return ok({ id: data.id });
}

export async function updateStudent(
  id: string,
  _prev: ActionResult<{ id: string }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string }>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const parsed = parseStudent(form);
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const row = toRow(parsed.data);
  // A disabled date field is omitted from the form. Do not write null over a stored date of birth.
  if (!form.has("dateOfBirth")) delete (row as { date_of_birth?: string | null }).date_of_birth;
  const { data, error } = await supabase.from("students").update(row).eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail("You do not have permission to do that.");
  revalidatePath("/admin/students", "layout");
  return ok({ id });
}

async function setStudentStatus(id: string, status: "active" | "withdrawn"): Promise<ActionResult<null>> {
  const caller = await requireActionRole("admin");
  if (isActionFailure(caller)) return caller;
  const supabase = await createServerSupabase();
  // Withdrawal also revokes the active link code (DB trigger students_revoke_codes_on_withdraw).
  const { data, error } = await supabase.from("students").update({ status }).eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail("You do not have permission to do that.");
  revalidatePath("/admin/students", "layout");
  return ok(null);
}

export async function withdrawStudent(id: string): Promise<ActionResult<null>> {
  return setStudentStatus(id, "withdrawn");
}

export async function reinstateStudent(id: string): Promise<ActionResult<null>> {
  return setStudentStatus(id, "active");
}
