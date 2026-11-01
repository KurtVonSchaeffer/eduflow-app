import { parseGrade } from "@/features/classes/grade";
import { isUuid } from "@/lib/ids";
import { escapeIlike } from "@/features/roster/search";
import type { Database } from "@/lib/database.types";
import { INCIDENT_TYPES } from "./schemas";

type IncidentStatus = Database["public"]["Enums"]["incident_status"];
type IncidentType = Database["public"]["Enums"]["incident_type"];

export const INCIDENT_PAGE_SIZE = 50;
export const EXPORT_ROW_CAP = 10_000;
const MAX_QUERY_LENGTH = 100;
const MAX_PAGE = 10_000;
const SAST_OFFSET = "+02:00"; // Africa/Johannesburg is UTC+2 all year.

/** The type filter is either one of the five categories or one of the school's observation types. */
export type TypeFilter = { kind: "category"; value: IncidentType } | { kind: "observation"; id: string };

export type IncidentFilters = {
  /** Learner name or admission number, lower-cased and trimmed. */
  q: string | null;
  classId: string | null;
  /** 0 = Grade R, 1–12. */
  grade: number | null;
  type: TypeFilter | null;
  /** null = every status the caller can see. */
  status: IncidentStatus | null;
  /** YYYY-MM-DD, school days (SAST). */
  from: string | null;
  to: string | null;
  page: number;
};

export type RawParams = Record<string, string | string[] | undefined> | URLSearchParams;

export const ALL_STATUSES: readonly IncidentStatus[] = ["draft", "submitted", "approved", "rejected", "withdrawn"];

function first(params: RawParams, key: string): string | undefined {
  if (params instanceof URLSearchParams) return params.get(key) ?? undefined;
  const v = params[key];
  return Array.isArray(v) ? v[0] : v;
}

/** A real calendar date in YYYY-MM-DD form, else null. */
export function parseIsoDate(input: string | undefined): string | null {
  if (!input || !/^\d{4}-\d{2}-\d{2}$/.test(input)) return null;
  const [y, m, d] = input.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return input;
}

function parseType(input: string | undefined): TypeFilter | null {
  if (!input) return null;
  if ((INCIDENT_TYPES as readonly string[]).includes(input)) return { kind: "category", value: input as IncidentType };
  if (isUuid(input)) return { kind: "observation", id: input.toLowerCase() };
  return null;
}

export type ParseOptions = {
  /** Statuses this portal may filter by; anything else is ignored. */
  allowedStatuses?: readonly IncidentStatus[];
  /** Used when no valid status is given (e.g. the admin review queue). */
  defaultStatus?: IncidentStatus | null;
};

/**
 * Reads the incident filters from search params. Invalid values are ignored (never errors), so a
 * hand-edited URL simply shows a wider list. `status=all` explicitly means every status.
 */
export function parseIncidentFilters(params: RawParams, options: ParseOptions = {}): IncidentFilters {
  const allowed = options.allowedStatuses ?? ALL_STATUSES;

  const rawQ = first(params, "q")?.trim().toLowerCase() ?? "";
  const q = rawQ ? rawQ.slice(0, MAX_QUERY_LENGTH) : null;

  const rawClass = first(params, "classId");
  const classId = rawClass && isUuid(rawClass) ? rawClass.toLowerCase() : null;

  const rawGrade = first(params, "grade")?.trim() ?? "";
  const parsedGrade = rawGrade ? parseGrade(rawGrade) : null;
  const grade = parsedGrade?.ok ? parsedGrade.grade : null;

  const rawStatus = first(params, "status");
  let status: IncidentStatus | null;
  if (rawStatus === "all") status = null;
  else if (rawStatus && (allowed as readonly string[]).includes(rawStatus)) status = rawStatus as IncidentStatus;
  else status = options.defaultStatus ?? null;

  let from = parseIsoDate(first(params, "from"));
  let to = parseIsoDate(first(params, "to"));
  if (from && to && from > to) {
    from = null;
    to = null;
  }

  const rawPage = first(params, "page");
  const pageNum = rawPage && /^\d{1,6}$/.test(rawPage) ? Number(rawPage) : 1;
  const page = pageNum >= 1 ? Math.min(pageNum, MAX_PAGE) : 1;

  return { q, classId, grade, type: parseType(first(params, "type")), status, from, to, page };
}

/** True when any narrowing filter (other than status and page) is set. */
export function hasActiveFilters(f: IncidentFilters): boolean {
  return !!(f.q || f.classId || f.grade !== null || f.type || f.from || f.to);
}

/** First instant of a SAST day, as an ISO timestamp. */
export function sastDayStart(date: string): string {
  return new Date(`${date}T00:00:00${SAST_OFFSET}`).toISOString();
}

/** First instant of the SAST day after `date`, as an ISO timestamp (an exclusive upper bound). */
export function sastNextDayStart(date: string): string {
  return new Date(new Date(`${date}T00:00:00${SAST_OFFSET}`).getTime() + 86_400_000).toISOString();
}

/** Search params for these filters (defaults omitted), for links and the export URL. */
export function filtersToSearchParams(
  f: IncidentFilters,
  extra: Record<string, string | undefined> = {},
  options: { defaultStatus?: IncidentStatus | null; includePage?: boolean } = {},
): URLSearchParams {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(extra)) if (v !== undefined) p.set(k, v);
  if (f.q) p.set("q", f.q);
  if (f.classId) p.set("classId", f.classId);
  if (f.grade !== null) p.set("grade", f.grade === 0 ? "R" : String(f.grade));
  if (f.type) p.set("type", f.type.kind === "category" ? f.type.value : f.type.id);
  const defaultStatus = options.defaultStatus ?? null;
  if (f.status !== defaultStatus) p.set("status", f.status ?? "all");
  if (f.from) p.set("from", f.from);
  if (f.to) p.set("to", f.to);
  if (options.includePage && f.page > 1) p.set("page", String(f.page));
  return p;
}

/** `path?query`, or just `path` when there are no params. */
export function withQuery(path: string, params: URLSearchParams): string {
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

/** The parts of a PostgREST query builder the filters use (keeps this module free of Supabase types). */
export interface FilterableQuery<Self> {
  eq(column: string, value: unknown): Self;
  ilike(column: string, pattern: string): Self;
  gte(column: string, value: unknown): Self;
  lt(column: string, value: unknown): Self;
}

/**
 * The `students(...)` embed for a query using these filters. Learner, class and grade filters need
 * inner joins so they narrow the incidents; otherwise outer joins keep incidents whose learner the
 * caller can no longer see.
 */
export function studentEmbed(f: IncidentFilters, columns = "first_name, last_name, admission_number"): string {
  const needsStudent = !!(f.q || f.classId || f.grade !== null);
  const classJoin = f.grade !== null ? "classes!inner(name, grade)" : "classes(name, grade)";
  return `students${needsStudent ? "!inner" : ""}(${columns}, ${classJoin})`;
}

/** Applies the filters (except status ordering and paging) to an incidents query. */
export function applyIncidentFilters<Q extends FilterableQuery<Q>>(query: Q, f: IncidentFilters): Q {
  let q = query;
  if (f.status) q = q.eq("status", f.status);
  if (f.q) q = q.ilike("students.search_text", `%${escapeIlike(f.q)}%`);
  if (f.classId) q = q.eq("students.class_id", f.classId);
  if (f.grade !== null) q = q.eq("students.classes.grade", f.grade);
  if (f.type?.kind === "category") q = q.eq("type", f.type.value);
  if (f.type?.kind === "observation") q = q.eq("observation_type_id", f.type.id);
  if (f.from) q = q.gte("occurred_at", sastDayStart(f.from));
  if (f.to) q = q.lt("occurred_at", sastNextDayStart(f.to));
  return q;
}

/** The filters as stored in the export audit entry (no paging; nulls dropped). */
export function filtersForAudit(f: IncidentFilters): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  if (f.q) out.q = f.q;
  if (f.classId) out.classId = f.classId;
  if (f.grade !== null) out.grade = f.grade;
  if (f.type) out.type = f.type.kind === "category" ? f.type.value : f.type.id;
  out.status = f.status ?? "all";
  if (f.from) out.from = f.from;
  if (f.to) out.to = f.to;
  return out;
}

/** Statuses an admin can see (RLS hides drafts). */
export const ADMIN_STATUSES: readonly IncidentStatus[] = ["submitted", "approved", "rejected", "withdrawn"];

/**
 * Admin incidents filters: without `view=all` the page is the review queue (always "submitted");
 * with it, any visible status. The export route reads the same params.
 */
export function parseAdminIncidentFilters(params: RawParams): { view: "review" | "all"; filters: IncidentFilters } {
  if (first(params, "view") === "all") {
    return { view: "all", filters: parseIncidentFilters(params, { allowedStatuses: ADMIN_STATUSES, defaultStatus: null }) };
  }
  return { view: "review", filters: { ...parseIncidentFilters(params), status: "submitted" } };
}

/** Teacher incidents filters: their own entries, any status, default all. */
export function parseTeacherIncidentFilters(params: RawParams): IncidentFilters {
  return parseIncidentFilters(params, { allowedStatuses: ALL_STATUSES, defaultStatus: null });
}
