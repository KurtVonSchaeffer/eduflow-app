import "server-only";
import { createServerSupabase } from "@/lib/supabase/server";
import type { ExportIncident } from "./csv";
import { applyIncidentFilters, EXPORT_ROW_CAP, studentEmbed, type IncidentFilters } from "./filters";

/** PostgREST returns at most this many rows per request (supabase/config.toml max_rows). */
const CHUNK = 1000;

export type ExportResult = { ok: true; rows: ExportIncident[] } | { ok: false; count: number };

/** Incidents matching `filters` for the CSV export, newest first, or the count when over the cap. */
export async function fetchIncidentsForExport(filters: IncidentFilters): Promise<ExportResult> {
  const supabase = await createServerSupabase();
  const select = [
    "id, occurred_at, type, severity, status, title, description, parent_summary, reviewed_at",
    studentEmbed(filters),
    "observation_types(label)",
    "reporter:profiles!incidents_reported_by_fkey(full_name)",
    "reviewer:profiles!incidents_reviewed_by_fkey(full_name)",
  ].join(", ");

  const head = await applyIncidentFilters(
    supabase.from("incidents").select("id, " + studentEmbed(filters, "id"), { count: "exact", head: true }),
    filters,
  );
  if (head.error) throw head.error;
  const count = head.count ?? 0;
  if (count > EXPORT_ROW_CAP) return { ok: false, count };

  const rows: ExportIncident[] = [];
  for (let from = 0; from < Math.min(count, EXPORT_ROW_CAP); from += CHUNK) {
    const { data, error } = await applyIncidentFilters(supabase.from("incidents").select(select), filters)
      .order("occurred_at", { ascending: false })
      .order("id")
      .range(from, from + CHUNK - 1);
    if (error) throw error;
    const chunk = (data ?? []) as unknown as ExportIncident[];
    rows.push(...chunk);
    if (chunk.length < CHUNK) break;
  }
  return { ok: true, rows: rows.slice(0, EXPORT_ROW_CAP) };
}
