"use server";

import { revalidatePath } from "@/lib/revalidate";
import { z } from "zod";
import { fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";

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
