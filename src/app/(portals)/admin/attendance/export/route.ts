import type { NextRequest } from "next/server";
import { getProfile } from "@/lib/auth";
import { createServerSupabase } from "@/lib/supabase/server";
import { ATTENDANCE_EXPORT_CAP, attendanceExportFilename, attendanceToCsv, parseAttendanceExportFilters } from "@/features/attendance/csv";
import { sastToday } from "@/features/attendance/logic";
import { fetchAttendanceForExport } from "@/features/attendance/queries";

const TEXT = { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" };

/** CSV of attendance for a date range, optionally one class (admins only; audited). */
export async function GET(request: NextRequest) {
  const profile = await getProfile();
  if (!profile || profile.status !== "active" || profile.role !== "admin") {
    return new Response("Only school administrators can export attendance.", { status: 403, headers: TEXT });
  }

  const parsed = parseAttendanceExportFilters(request.nextUrl.searchParams, sastToday(new Date()));
  if (!parsed.ok) return new Response(parsed.error, { status: 400, headers: TEXT });
  const { filters } = parsed;

  const result = await fetchAttendanceForExport(filters);
  if (!result.ok) {
    return new Response(
      `This range has ${result.count.toLocaleString("en-ZA")} attendance rows. An export can include up to ` +
        `${ATTENDANCE_EXPORT_CAP.toLocaleString("en-ZA")}. Choose a shorter date range or one class and try again.`,
      { status: 400, headers: TEXT },
    );
  }

  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("audit_attendance_export", {
    filters: { from: filters.from, to: filters.to, classId: filters.classId },
    rows: result.rows.length,
  });
  // No audit entry, no export.
  if (error) return new Response("The export could not be recorded. Please try again.", { status: 500, headers: TEXT });

  return new Response(attendanceToCsv(result.rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${attendanceExportFilename(filters)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
