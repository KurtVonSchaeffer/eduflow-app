"use server";

import { revalidatePath } from "@/lib/revalidate";
import { z } from "zod";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { sastToday } from "@/features/attendance/logic";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import { readOnlyFromSchema } from "./suspension";

const createSchoolSchema = z.object({
  name: z.string().trim().min(2, "Enter the school's name.").max(120, "Name is too long."),
  slug: z.string().trim().regex(/^[a-z0-9-]{3,40}$/, "Use 3–40 lowercase letters, numbers or dashes."),
  linkCodePrefix: z.string().trim().toUpperCase().regex(/^[A-Z]{2,5}$/, "Use 2–5 letters."),
});

export async function createSchool(
  _prev: ActionResult<{ id: string }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string }>> {
  const caller = await requireActionRole("super_admin");
  if (isActionFailure(caller)) return caller;
  const parsed = createSchoolSchema.safeParse({
    name: form.get("name"),
    slug: form.get("slug"),
    linkCodePrefix: form.get("linkCodePrefix"),
  });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase(); // RLS: only super-admins may insert schools
  const { data, error } = await supabase
    .from("schools")
    .insert({ name: parsed.data.name, slug: parsed.data.slug, link_code_prefix: parsed.data.linkCodePrefix })
    .select("id")
    .single();
  if (error) return fromDbError(error);
  revalidatePath("/super-admin", "layout");
  return ok({ id: data.id });
}

/** Suspends a school from a day on (YYYY-MM-DD): from then it is view-only. Null restores it. */
export async function setReadOnlyFrom(schoolId: string, date: string | null): Promise<ActionResult<null>> {
  const caller = await requireActionRole("super_admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(schoolId)) return fail("That school could not be found.");
  const parsed = readOnlyFromSchema(sastToday(new Date())).nullable().safeParse(date);
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const supabase = await createServerSupabase(); // RLS and schools_guard: only super-admins may change this
  const { data, error } = await supabase.from("schools").update({ read_only_from: parsed.data }).eq("id", schoolId).select("id");
  if (error) return fromDbError(error);
  if (data.length === 0) return fail("That school could not be found.");
  revalidatePath("/super-admin", "layout");
  return ok(null);
}
