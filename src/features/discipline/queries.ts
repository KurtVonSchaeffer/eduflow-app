import "server-only";
import type { Tables } from "@/lib/database.types";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import { attendanceEntry, detentionEntry, incidentEntry, inOrder, messageEntry, periodBounds, versionEntry, type RecordEntry, type RecordPeriod } from "./record";
import type { Outcome } from "./schemas";

export type Detention = {
  id: string;
  heldOn: string;
  reason: string;
  givenBy: string | null;
  createdAt: string;
  outcome: Outcome | null;
  supervisor: string;
  note: string;
  recordedBy: string | null;
  recordedAt: string | null;
};

const DETENTION_SELECT =
  "id, held_on, reason, created_at, outcome, supervisor, note, recorded_at, giver:profiles!detentions_created_by_fkey(full_name), recorder:profiles!detentions_recorded_by_fkey(full_name)";

type DetentionRow = Pick<Tables<"detentions">, "id" | "held_on" | "reason" | "created_at" | "outcome" | "supervisor" | "note" | "recorded_at"> & {
  giver: { full_name: string } | null;
  recorder: { full_name: string } | null;
};

function toDetention(r: DetentionRow): Detention {
  return {
    id: r.id,
    heldOn: r.held_on,
    reason: r.reason,
    givenBy: r.giver?.full_name ?? null,
    createdAt: r.created_at,
    outcome: r.outcome as Outcome | null, // the table allows only these three
    supervisor: r.supervisor,
    note: r.note,
    recordedBy: r.recorder?.full_name ?? null,
    recordedAt: r.recorded_at,
  };
}

/** A learner's detentions, latest first (RLS: their teachers, grade head and school admins). */
export async function listDetentions(studentId: string): Promise<Detention[]> {
  if (!isUuid(studentId)) return [];
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("detentions")
    .select(DETENTION_SELECT)
    .eq("student_id", studentId)
    .order("held_on", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(toDetention);
}

export type IncidentVersion = { id: string; title: string; description: string; severity: string; occurredAt: string; sentBackAt: string; sentBackBy: string | null; note: string };

/** What an incident report said each time it was sent back, oldest first (RLS: staff who can open the report). */
export async function listIncidentVersions(incidentId: string): Promise<IncidentVersion[]> {
  if (!isUuid(incidentId)) return [];
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("incident_versions")
    .select("id, title, description, severity, occurred_at, sent_back_at, sent_back_note, profiles(full_name)")
    .eq("incident_id", incidentId)
    .order("sent_back_at");
  if (error) throw error;
  return (data ?? []).map((v) => ({
    id: v.id,
    title: v.title,
    description: v.description,
    severity: v.severity,
    occurredAt: v.occurred_at,
    sentBackAt: v.sent_back_at,
    sentBackBy: v.profiles?.full_name ?? null,
    note: v.sent_back_note,
  }));
}

const PAGE = 1000; // PostgREST returns at most this many rows at once

const FIRST_ID = "00000000-0000-0000-0000-000000000000";

/** Every row of a query ordered by id, so a long record is never cut short. Each page starts after the last id read, so a row added meanwhile can't repeat one. */
async function allRows<T extends { id: string }>(page: (after: string) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const rows: T[] = [];
  for (let after = FIRST_ID; ; after = rows[rows.length - 1].id) {
    const { data, error } = await page(after);
    if (error) throw error;
    rows.push(...(data ?? []));
    if ((data ?? []).length < PAGE) return rows;
  }
}

/**
 * Everything on file about one learner's conduct in a period, oldest first: incident reports and their
 * earlier wording, detentions, messages with parents, and days not marked present. For admin pages:
 * RLS gives other staff only part of it. Drafts are never included (admins cannot read them).
 */
export async function getLearnerRecord(studentId: string, period: RecordPeriod): Promise<RecordEntry[]> {
  if (!isUuid(studentId)) return [];
  const supabase = await createServerSupabase();
  const { start, end } = periodBounds(period);
  const [incidents, versions, detentions, messages, attendance] = await Promise.all([
    allRows((after) =>
      supabase
        .from("incidents")
        .select(
          "id, title, type, severity, description, status, occurred_at, created_at, parent_summary, reviewed_at, reporter:profiles!incidents_reported_by_fkey(full_name), reviewer:profiles!incidents_reviewed_by_fkey(full_name), incident_reads(read_at, profiles(full_name))",
        )
        .eq("student_id", studentId)
        .neq("status", "draft")
        .gte("occurred_at", start)
        .lt("occurred_at", end)
        .gt("id", after)
        .order("id")
        .limit(PAGE),
    ),
    allRows((after) =>
      supabase
        .from("incident_versions")
        .select("id, title, type, severity, description, occurred_at, sent_back_at, sent_back_note, profiles(full_name)")
        .eq("student_id", studentId)
        .gte("sent_back_at", start)
        .lt("sent_back_at", end)
        .gt("id", after)
        .order("id")
        .limit(PAGE),
    ),
    allRows((after) =>
      supabase
        .from("detentions")
        .select(DETENTION_SELECT)
        .eq("student_id", studentId)
        .gte("held_on", period.from)
        .lte("held_on", period.to)
        .gt("id", after)
        .order("id")
        .limit(PAGE),
    ),
    allRows((after) =>
      supabase
        .from("messages")
        .select("id, body, sender_name, from_parent, created_at, parent:profiles!messages_parent_id_fkey(full_name)")
        .eq("student_id", studentId)
        .gte("created_at", start)
        .lt("created_at", end)
        .gt("id", after)
        .order("id")
        .limit(PAGE),
    ),
    allRows((after) =>
      supabase
        .from("attendance")
        .select("id, date, status, note")
        .eq("student_id", studentId)
        .neq("status", "present")
        .gte("date", period.from)
        .lte("date", period.to)
        .gt("id", after)
        .order("id")
        .limit(PAGE),
    ),
  ]);
  return inOrder([
    ...incidents.map(incidentEntry),
    ...versions.map(versionEntry),
    ...detentions.map((d) => detentionEntry(toDetention(d))),
    ...messages.map(messageEntry),
    ...attendance.map(attendanceEntry),
  ]);
}
