import { z } from "zod";
import { sastToday } from "@/features/attendance/logic";
import { CRM_COLUMNS, crmDbError, crmJson, crmUnauthorized, isCrm, toCrmSchool } from "@/features/schools/crm";
import { readOnlyFromSchema } from "@/features/schools/suspension";
import { isUuid } from "@/lib/ids";
import { createAdminSupabase } from "@/lib/supabase/admin";

/** Suspends a school from a day on, or restores it with null, as the super-admin's school page does. See docs/crm-api.md. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  if (!isCrm(request)) return crmUnauthorized();
  const { id } = await params;
  const schema = z.strictObject({ readOnlyFrom: readOnlyFromSchema(sastToday(new Date())).nullable() });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return crmJson({ error: `Send {"readOnlyFrom": "YYYY-MM-DD"} with today or a later date, or {"readOnlyFrom": null}.` }, 400);
  if (!isUuid(id)) return crmJson({ error: "No such school." }, 404);
  const { data, error } = await createAdminSupabase()
    .from("schools")
    .update({ read_only_from: parsed.data.readOnlyFrom })
    .eq("id", id)
    .select(CRM_COLUMNS)
    .maybeSingle();
  if (error) return crmDbError(error);
  if (!data) return crmJson({ error: "No such school." }, 404);
  return crmJson(toCrmSchool(data));
}
