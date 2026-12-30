import "server-only";
import { allRows, PAGE } from "@/lib/all-rows";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import type { AttendanceStatus } from "@/features/attendance/logic";
import { PRIVACY_VERSION } from "./policy";

const OUT_OF_DATE = `privacy_version.is.null,privacy_version.neq.${PRIVACY_VERSION}`;

/** The signed-in parent has a child linked without having accepted the current policy (RLS: own links). */
export async function hasPolicyToAccept(): Promise<boolean> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("guardianships").select("student_id").or(OUT_OF_DATE).limit(1);
  if (error) throw error;
  return data.length > 0;
}

export type DeletionRequest = { status: "pending" | "approved" | "refused"; reason: string; createdAt: string };

/** The latest request to delete this child's records (RLS: the child's linked parents). */
export async function getDeletionRequest(studentId: string): Promise<DeletionRequest | null> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("deletion_requests")
    .select("status, reason, created_at")
    .eq("student_id", studentId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data && { status: data.status as DeletionRequest["status"], reason: data.reason, createdAt: data.created_at };
}

export type OpenDeletionRequest = { id: string; createdAt: string; askedBy: string; started: boolean; studentId: string; learnerName: string; admissionNumber: string; parents: string[] };

/** Requests the school still has to answer, oldest first (RLS: the admin's school). */
export async function listOpenDeletionRequests(): Promise<OpenDeletionRequest[]> {
  const supabase = await createServerSupabase();
  const requests = await allRows((after) =>
    supabase
      .from("deletion_requests")
      .select(
        "id, created_at, deleting_at, asker:profiles!deletion_requests_requested_by_fkey(full_name), students!inner(id, first_name, last_name, admission_number, guardianships(profiles(full_name)))",
      )
      .eq("status", "pending")
      .gt("id", after)
      .order("id")
      .limit(PAGE),
  );
  return requests.toSorted((a, b) => a.created_at.localeCompare(b.created_at)).map((r) => ({
    id: r.id,
    createdAt: r.created_at,
    started: r.deleting_at !== null,
    askedBy: r.asker?.full_name ?? "A parent",
    studentId: r.students.id,
    learnerName: `${r.students.first_name} ${r.students.last_name}`,
    admissionNumber: r.students.admission_number,
    parents: r.students.guardianships.flatMap((g) => (g.profiles ? [g.profiles.full_name] : [])),
  }));
}

export type DecidedDeletionRequest = { id: string; approved: boolean; decidedAt: string | null; decidedBy: string | null; learnerName: string | null };

const RECENT_DECISIONS = 50;

/** The latest answers. A learner who was deleted has no name any more. */
export async function listDecidedDeletionRequests(): Promise<DecidedDeletionRequest[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("deletion_requests")
    .select("id, status, decided_at, decider:profiles!deletion_requests_decided_by_fkey(full_name), students(first_name, last_name)")
    .neq("status", "pending")
    .order("decided_at", { ascending: false })
    .limit(RECENT_DECISIONS);
  if (error) throw error;
  return data.map((r) => ({
    id: r.id,
    approved: r.status === "approved",
    decidedAt: r.decided_at,
    decidedBy: r.decider?.full_name ?? null,
    learnerName: r.students ? `${r.students.first_name} ${r.students.last_name}` : null,
  }));
}

export type NotAccepted = { key: string; parentName: string; email: string; studentId: string; learnerName: string };

export const NOT_ACCEPTED_SHOWN = 100;

/** Linked parents of active learners who have not accepted the current policy: how many, and the first ones. */
export async function listNotAccepted(): Promise<{ total: number; parents: NotAccepted[] }> {
  const supabase = await createServerSupabase();
  const { data, count, error } = await supabase
    .from("guardianships")
    .select("parent_id, profiles(full_name, email), students!inner(id, first_name, last_name, status)", { count: "exact" })
    .eq("students.status", "active")
    .or(OUT_OF_DATE)
    .order("created_at")
    .order("parent_id")
    .limit(NOT_ACCEPTED_SHOWN);
  if (error) throw error;
  return {
    total: count ?? 0,
    parents: data.map((g) => ({
      key: `${g.parent_id}-${g.students.id}`,
      parentName: g.profiles?.full_name ?? "Unknown",
      email: g.profiles?.email ?? "",
      studentId: g.students.id,
      learnerName: `${g.students.first_name} ${g.students.last_name}`,
    })),
  };
}

export type ChildCopy = {
  dateOfBirth: string | null;
  admissionNumber: string;
  acceptedAt: string | null;
  attendance: { id: string; date: string; status: AttendanceStatus }[];
  marks: { id: string; subject: string; title: string; date: string; mark: number; outOf: number }[];
  slips: { id: string; title: string; onDate: string; allowed: boolean; answeredAt: string }[];
  messages: { id: string; body: string; senderName: string; createdAt: string }[];
};

/**
 * What other pages show a parent only in part, in full and oldest first, for their own copy.
 * RLS decides: a parent gets their own child's rows and their own conversation, nothing else.
 */
export async function getChildCopy(studentId: string, parentId: string): Promise<ChildCopy> {
  const supabase = await createServerSupabase();
  const [learner, link, attendance, marks, slips, messages, dob] = await Promise.all([
    supabase.from("students").select("admission_number").eq("id", studentId).single(),
    supabase.from("guardianships").select("privacy_accepted_at").eq("student_id", studentId).eq("parent_id", parentId).single(),
    allRows((after) => supabase.from("attendance").select("id, date, status").eq("student_id", studentId).gt("id", after).order("id").limit(PAGE)),
    allRows((after) =>
      supabase.from("assessments").select("id, subject, title, date, out_of, marks!inner(mark)").eq("marks.student_id", studentId).gt("id", after).order("id").limit(PAGE),
    ),
    allRows((after) =>
      supabase.from("slip_answers").select("id, allowed, answered_at, permission_slips!inner(title, on_date)").eq("student_id", studentId).gt("id", after).order("id").limit(PAGE),
    ),
    allRows((after) => supabase.from("messages").select("id, body, sender_name, created_at").eq("student_id", studentId).gt("id", after).order("id").limit(PAGE)),
    supabase.rpc("student_date_of_birth", { p_student: studentId }),
  ]);
  if (learner.error) throw learner.error;
  if (link.error) throw link.error;
  if (dob.error) throw dob.error;
  return {
    dateOfBirth: dob.data,
    admissionNumber: learner.data.admission_number,
    acceptedAt: link.data.privacy_accepted_at,
    attendance: attendance.toSorted((a, b) => a.date.localeCompare(b.date)),
    marks: marks
      .map((a) => ({ id: a.id, subject: a.subject, title: a.title, date: a.date, mark: a.marks[0].mark, outOf: a.out_of }))
      .toSorted((a, b) => a.date.localeCompare(b.date)),
    slips: slips
      .map((a) => ({ id: a.id, title: a.permission_slips.title, onDate: a.permission_slips.on_date, allowed: a.allowed, answeredAt: a.answered_at }))
      .toSorted((a, b) => a.onDate.localeCompare(b.onDate)),
    messages: messages
      .map((m) => ({ id: m.id, body: m.body, senderName: m.sender_name, createdAt: m.created_at }))
      .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

export type ConsentState = {
  consented: boolean;
  noticeVersion: string | null;
  consentedAt: string | null;
  guardianId: string | null;
};

export async function getLearnerConsent(studentId: string): Promise<ConsentState> {
  if (!isUuid(studentId)) return { consented: false, noticeVersion: null, consentedAt: null, guardianId: null };
  const supabase = await createServerSupabase();
  const { data } = await supabase
    .from("learner_consents")
    .select("notice_version, consented_at, guardian_id")
    .eq("student_id", studentId)
    .is("withdrawn_at", null)
    .maybeSingle();
  return {
    consented: !!data,
    noticeVersion: data?.notice_version ?? null,
    consentedAt: data?.consented_at ?? null,
    guardianId: data?.guardian_id ?? null,
  };
}

export type OutstandingConsent = { id: string; name: string; admissionNumber: string };

export async function listLearnersWithoutConsent(): Promise<OutstandingConsent[]> {
  const supabase = await createServerSupabase();
  const { data: students, error } = await supabase
    .from("students")
    .select("id, first_name, last_name, admission_number")
    .eq("status", "active")
    .order("last_name");
  if (error) throw error;
  const { data: consents } = await supabase.from("learner_consents").select("student_id").is("withdrawn_at", null);
  const have = new Set((consents ?? []).map((c) => c.student_id));
  return (students ?? [])
    .filter((s) => !have.has(s.id))
    .map((s) => ({ id: s.id, name: `${s.first_name} ${s.last_name}`, admissionNumber: s.admission_number }));
}

export async function listPendingFileDeletions(): Promise<number> {
  const supabase = await createServerSupabase();
  const { count, error } = await supabase
    .from("attachment_deletion_queue")
    .select("id", { count: "exact", head: true })
    .is("removed_at", null);
  if (error) throw error;
  return count ?? 0;
}

export async function childrenNeedingConsent(): Promise<{ id: string; firstName: string }[]> {
  const supabase = await createServerSupabase();
  const { data: children } = await supabase.from("students").select("id, first_name");
  const out: { id: string; firstName: string }[] = [];
  for (const child of children ?? []) {
    const consent = await getLearnerConsent(child.id);
    if (!consent.consented) out.push({ id: child.id, firstName: child.first_name });
  }
  return out;
}
