import { CRM_COLUMNS, crmDbError, crmJson, crmUnauthorized, isCrm, toCrmSchool } from "@/features/schools/crm";
import { allRows, PAGE } from "@/lib/all-rows";
import { createAdminSupabase } from "@/lib/supabase/admin";

/** Every school and whether it is suspended, for the CRM. See docs/crm-api.md. */
export async function GET(request: Request): Promise<Response> {
  if (!isCrm(request)) return crmUnauthorized();
  const supabase = createAdminSupabase();
  try {
    const schools = await allRows((after) => supabase.from("schools").select(CRM_COLUMNS).gt("id", after).order("id").limit(PAGE));
    return crmJson({ schools: schools.map(toCrmSchool) });
  } catch (error) {
    return crmDbError(error);
  }
}
