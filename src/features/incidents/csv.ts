import { formatGrade } from "@/features/classes/grade";
import { CATEGORY_LABEL } from "@/features/grade-views/logic";
import type { Database } from "@/lib/database.types";

type IncidentStatus = Database["public"]["Enums"]["incident_status"];
type IncidentType = Database["public"]["Enums"]["incident_type"];
type IncidentSeverity = Database["public"]["Enums"]["incident_severity"];

const BOM = "\uFEFF";
const CRLF = "\r\n";

/**
 * One CSV cell. Cells a spreadsheet would read as a formula (starting with =, +, -, @, tab or CR)
 * get a leading apostrophe; cells with commas, quotes or line breaks are quoted (RFC 4180).
 */
export function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** A whole CSV document: UTF-8 BOM (so Excel reads accents), CRLF line endings, trailing CRLF. */
export function toCsv(rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>): string {
  return BOM + rows.map((r) => r.map(csvCell).join(",")).join(CRLF) + CRLF;
}

export const EXPORT_HEADER = [
  "Occurred at",
  "Learner",
  "Admission number",
  "Class",
  "Grade",
  "Category",
  "Observation type",
  "Severity",
  "Status",
  "Title",
  "Teacher's description",
  "Parent summary",
  "Reporter",
  "Reviewer",
  "Reviewed at",
] as const;

export type ExportIncident = {
  occurred_at: string;
  type: IncidentType;
  severity: IncidentSeverity;
  status: IncidentStatus;
  title: string;
  description: string;
  parent_summary: string | null;
  reviewed_at: string | null;
  students: {
    first_name: string;
    last_name: string;
    admission_number: string;
    classes: { name: string; grade: number | null } | null;
  } | null;
  observation_types: { label: string } | null;
  reporter: { full_name: string } | null;
  reviewer: { full_name: string } | null;
};

const SEVERITY: Record<IncidentSeverity, string> = { low: "Low", medium: "Medium", high: "High" };
const STATUS: Record<IncidentStatus, string> = {
  draft: "Draft",
  submitted: "Awaiting review",
  rejected: "Changes requested",
  approved: "Shared with parents",
  withdrawn: "Withdrawn",
};

const SAST_OFFSET_MS = 2 * 3_600_000; // Africa/Johannesburg is UTC+2 all year.

/** "2026-11-01 14:05" in school time (sorts correctly in a spreadsheet). */
export function sastDateTime(iso: string | null): string {
  if (!iso) return "";
  return new Date(new Date(iso).getTime() + SAST_OFFSET_MS).toISOString().slice(0, 16).replace("T", " ");
}

/** "2026-11-01" in school time. */
export function sastDate(now: Date): string {
  return new Date(now.getTime() + SAST_OFFSET_MS).toISOString().slice(0, 10);
}

export function exportFilename(now: Date): string {
  return `eduflow-incidents-${sastDate(now)}.csv`;
}

export function incidentExportRow(i: ExportIncident): string[] {
  const s = i.students;
  return [
    sastDateTime(i.occurred_at),
    s ? `${s.first_name} ${s.last_name}` : "",
    s?.admission_number ?? "",
    s?.classes?.name ?? "",
    formatGrade(s?.classes?.grade) ?? "",
    CATEGORY_LABEL[i.type] ?? i.type,
    i.observation_types?.label ?? "",
    SEVERITY[i.severity] ?? i.severity,
    STATUS[i.status] ?? i.status,
    i.title,
    i.description,
    // Only a summary that was actually shared with parents.
    i.status === "approved" ? (i.parent_summary ?? "") : "",
    i.reporter?.full_name ?? "",
    i.reviewer?.full_name ?? "",
    sastDateTime(i.reviewed_at),
  ];
}

export function incidentsToCsv(rows: ExportIncident[]): string {
  return toCsv([[...EXPORT_HEADER], ...rows.map(incidentExportRow)]);
}
