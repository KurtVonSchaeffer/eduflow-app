import { getProfile } from "@/lib/auth";
import { IMPORT_TEMPLATE_CSV, IMPORT_TEMPLATE_FILENAME } from "@/features/roster/import/template";

/** The learner import template (admins only; the proxy also guards /admin). */
export async function GET() {
  const profile = await getProfile();
  if (!profile || profile.status !== "active" || profile.role !== "admin") {
    return new Response("Not found", { status: 404 });
  }
  return new Response(IMPORT_TEMPLATE_CSV, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${IMPORT_TEMPLATE_FILENAME}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
