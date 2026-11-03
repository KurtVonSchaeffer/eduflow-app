import type { NextRequest } from "next/server";
import { getProfile } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { exportFilename, incidentsToCsv } from "@/features/incidents/csv";
import { fetchIncidentsForExport } from "@/features/incidents/export";
import { EXPORT_ROW_CAP, filtersForAudit, parseAdminIncidentFilters } from "@/features/incidents/filters";

const TEXT = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" };

/** CSV of the incidents matching the admin incidents page's filters (admins only; audited). */
export async function GET(request: NextRequest) {
  const profile = await getProfile();
  if (!profile || profile.status !== "active" || profile.role !== "admin") {
    return new Response("Only school administrators can export incidents.", { status: 403, headers: TEXT });
  }

  const { filters } = parseAdminIncidentFilters(request.nextUrl.searchParams);
  const result = await fetchIncidentsForExport(filters);
  if (!result.ok) {
    return new Response(
      `These filters match ${result.count.toLocaleString("en-ZA")} incidents. An export can include up to ` +
        `${EXPORT_ROW_CAP.toLocaleString("en-ZA")}. Narrow the filters (for example a shorter date range) and try again.`,
      { status: 400, headers: TEXT },
    );
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("audit_incident_export", {
    filters: filtersForAudit(filters),
    rows: result.rows.length,
  });
  // No audit entry, no export.
  if (error) return new Response("The export could not be recorded. Please try again.", { status: 500, headers: TEXT });

  return new Response(incidentsToCsv(result.rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${exportFilename(new Date())}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
