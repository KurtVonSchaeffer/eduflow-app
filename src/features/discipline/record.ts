/** Pure helpers for a learner's printable record: the period, and one plain entry per thing on file. */
import { addDays, sastTime, sastToday, STATUS_LABEL, type AttendanceStatus } from "@/features/attendance/logic";
import { parseIsoDate } from "@/features/incidents/filters";
import type { Tables } from "@/lib/database.types";
import { formatDate, formatDateTime } from "@/lib/format";
import type { Detention } from "./queries";
import { OUTCOMES } from "./schemas";

export type RecordPeriod = { from: string; to: string };
export type RecordKind = "Incident" | "Earlier wording" | "Detention" | "Message" | "Attendance";
export type RecordEntry = {
  id: string;
  kind: RecordKind;
  /** YYYY-MM-DD in South African time. */
  date: string;
  /** HH:MM, or null when only the day is known. */
  time: string | null;
  /** The exact moment, for putting entries in order; null when only the day is known. */
  moment: string | null;
  title: string;
  /** What was written at the time, word for word. */
  body: string;
  /** Who, when and what followed. */
  facts: string[];
};

/** The period asked for in the address; this calendar year so far when it is missing or not a date. */
export function parsePeriod(params: Record<string, string | string[] | undefined>, today: string): RecordPeriod {
  const day = (v: string | string[] | undefined, fallback: string) => (typeof v === "string" && parseIsoDate(v) ? v : fallback);
  const from = day(params.from, `${today.slice(0, 4)}-01-01`);
  const to = day(params.to, today);
  return from <= to ? { from, to } : { from: to, to: from };
}

/** The moments a period starts and ends (`end` is just past it), in South African time. */
export function periodBounds({ from, to }: RecordPeriod): { start: string; end: string } {
  return { start: `${from}T00:00:00+02:00`, end: `${addDays(to, 1)}T00:00:00+02:00` };
}

const at = (iso: string) => ({ date: sastToday(new Date(iso)), time: sastTime(iso), moment: iso });
const by = (name: string | null | undefined) => name ?? "someone no longer on EduFlow";
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

type Person = { full_name: string } | null;
type IncidentText = Pick<Tables<"incidents">, "id" | "title" | "type" | "severity" | "description" | "occurred_at">;
type IncidentRow = IncidentText &
  Pick<Tables<"incidents">, "status" | "created_at" | "parent_summary" | "reviewed_at"> & {
    reporter: Person;
    reviewer: Person;
    incident_reads: { read_at: string; profiles: Person }[];
  };

function outcomeOfReport(r: IncidentRow): string[] {
  const reviewed = `${by(r.reviewer?.full_name)} on ${r.reviewed_at ? formatDateTime(r.reviewed_at) : "an unknown date"}`;
  if (r.status === "submitted") return ["Waiting for the school's review."];
  if (r.status === "rejected") return [`Sent back for changes by ${reviewed}.`];
  return [
    `Approved by ${reviewed}.${r.status === "withdrawn" ? " Withdrawn afterwards, so parents no longer see it." : ""}`,
    `Shared with parents: ${r.parent_summary ?? ""}`,
    ...(r.incident_reads.length > 0
      ? r.incident_reads.map((read) => `Read by ${by(read.profiles?.full_name)} on ${formatDateTime(read.read_at)}.`)
      : ["No parent has opened it."]),
  ];
}

export function incidentEntry(r: IncidentRow): RecordEntry {
  return {
    id: r.id,
    kind: "Incident",
    ...at(r.occurred_at),
    title: r.title,
    body: r.description,
    facts: [
      `${capital(r.type)}, ${r.severity} severity.`,
      `Reported by ${by(r.reporter?.full_name)} on ${formatDateTime(r.created_at)}.`,
      ...outcomeOfReport(r),
    ],
  };
}

export function versionEntry(v: IncidentText & { sent_back_at: string; sent_back_note: string; profiles: Person }): RecordEntry {
  return {
    id: v.id,
    kind: "Earlier wording",
    ...at(v.sent_back_at),
    title: v.title,
    body: v.description,
    facts: [
      `${capital(v.type)}, ${v.severity} severity. Happened on ${formatDateTime(v.occurred_at)}.`,
      `This is what the report said when ${by(v.profiles?.full_name)} sent it back with the note: ${v.sent_back_note}`,
    ],
  };
}

export function detentionEntry(d: Detention): RecordEntry {
  const recorded = `Recorded by ${by(d.recordedBy)} on ${d.recordedAt ? formatDateTime(d.recordedAt) : "an unknown date"}.`;
  return {
    id: d.id,
    kind: "Detention",
    date: d.heldOn,
    time: null,
    moment: null,
    title: d.outcome ? OUTCOMES[d.outcome] : "Not recorded yet whether the learner came",
    body: d.reason,
    facts: [
      `Given by ${by(d.givenBy)} on ${formatDateTime(d.createdAt)}.`,
      ...(d.supervisor ? [`Supervised by ${d.supervisor}.`] : []),
      ...(d.note ? [`Note: ${d.note}`] : []),
      ...(d.outcome ? [recorded] : []),
    ],
  };
}

export function messageEntry(m: Pick<Tables<"messages">, "id" | "body" | "sender_name" | "from_parent" | "created_at"> & { parent: Person }): RecordEntry {
  return {
    id: m.id,
    kind: "Message",
    ...at(m.created_at),
    title: m.from_parent ? `From ${m.sender_name} (parent)` : `From ${m.sender_name} to ${by(m.parent?.full_name)} (parent)`,
    body: m.body,
    facts: [],
  };
}

export function attendanceEntry(a: { id: string; date: string; status: AttendanceStatus; note: string | null }): RecordEntry {
  return { id: a.id, kind: "Attendance", date: a.date, time: null, moment: null, title: STATUS_LABEL[a.status], body: a.note ?? "", facts: [] };
}

/** Oldest first; things known only by their day come before the timed ones of that day. */
export function inOrder(entries: readonly RecordEntry[]): RecordEntry[] {
  const key = (e: RecordEntry) => `${e.date} ${e.moment ?? ""}`;
  return [...entries].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

/** The totals shown at the top of the record. */
export function countEntries(entries: readonly RecordEntry[]): { label: string; count: number }[] {
  const days = (status: AttendanceStatus) => entries.filter((e) => e.kind === "Attendance" && e.title === STATUS_LABEL[status]).length;
  const ofKind = (kind: RecordKind) => entries.filter((e) => e.kind === kind).length;
  return [
    { label: "Incidents", count: ofKind("Incident") },
    { label: "Detentions", count: ofKind("Detention") },
    { label: "Messages", count: ofKind("Message") },
    { label: "Days absent", count: days("absent") },
    { label: "Days late", count: days("late") },
    { label: "Days excused", count: days("excused") },
  ];
}

/** "1 Jan 2026 to 28 Dec 2026" */
export function periodLabel({ from, to }: RecordPeriod): string {
  return `${formatDate(from)} to ${formatDate(to)}`;
}
