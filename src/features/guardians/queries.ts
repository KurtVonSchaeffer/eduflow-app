import "server-only";
import { allRows, PAGE } from "@/lib/all-rows";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";
import { unreadIds } from "@/features/read-receipts/logic";
import { readIncidentIds } from "@/features/read-receipts/queries";

export type LinkedChild = { id: string; firstName: string; lastName: string };

/** Children the signed-in parent guards (RLS limits rows to their own guardianships). */
export async function listLinkedChildren(): Promise<LinkedChild[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("students")
    .select("id, first_name, last_name")
    .order("first_name");
  if (error) throw error;
  return (data ?? []).map((s) => ({ id: s.id, firstName: s.first_name, lastName: s.last_name }));
}

export type Guardian = { parentId: string; fullName: string; email: string; relationship: string | null };

/** Guardians linked to a student, as visible to the caller (admins: own school). */
export async function listGuardians(studentId: string): Promise<Guardian[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("guardianships")
    .select("parent_id, relationship, profiles(full_name, email)")
    .eq("student_id", studentId);
  if (error) throw error;
  return (data ?? []).map((g) => ({
    parentId: g.parent_id,
    relationship: g.relationship,
    fullName: g.profiles?.full_name ?? "Unknown",
    email: g.profiles?.email ?? "",
  }));
}

export type ChildUpdate = { id: string; title: string; summary: string; type: string; occurredAt: string };
export type ChildSummary = {
  id: string;
  firstName: string;
  lastName: string;
  classId: string | null;
  className: string | null;
  homeroomTeacher: string | null;
  latestUpdate: { title: string; occurredAt: string } | null;
  /** Approved updates the signed-in parent has not opened yet (0 when not worked out). */
  newUpdates: number;
};

/** Approved, parent-facing updates for a child. Reads ONLY the parent_incidents view (no staff-only fields). */
export async function listChildUpdates(studentId: string): Promise<ChildUpdate[]> {
  const supabase = await createServerSupabase();
  const updates = await allRows((after) =>
    supabase.from("parent_incidents").select("id, title, parent_summary, type, occurred_at").eq("student_id", studentId).gt("id", after).order("id").limit(PAGE),
  );
  return updates.toSorted((a, b) => b.occurred_at!.localeCompare(a.occurred_at!)).map((u) => ({
    id: u.id!,
    title: u.title!,
    summary: u.parent_summary ?? "",
    type: u.type!,
    occurredAt: u.occurred_at!,
  }));
}

type StudentRow = { id: string; first_name: string; last_name: string; class_id: string | null; classes: { name: string } | null };

async function toChildSummary(s: StudentRow): Promise<{ summary: ChildSummary; updateIds: string[] }> {
  const supabase = await createServerSupabase();
  const [teacher, updates] = await Promise.all([
    s.class_id ? supabase.rpc("class_homeroom_name", { p_class: s.class_id }) : Promise.resolve({ data: null }),
    listChildUpdates(s.id),
  ]);
  return {
    summary: {
      id: s.id,
      firstName: s.first_name,
      lastName: s.last_name,
      classId: s.class_id,
      className: s.classes?.name ?? null,
      homeroomTeacher: (teacher.data as string | null) ?? null,
      latestUpdate: updates[0] ? { title: updates[0].title, occurredAt: updates[0].occurredAt } : null,
      newUpdates: 0,
    },
    updateIds: updates.map((u) => u.id),
  };
}

/**
 * The signed-in parent's children (RLS: guardianships), with class, homeroom teacher, latest
 * update and how many approved updates the parent has not opened yet.
 */
export async function listMyChildren(): Promise<ChildSummary[]> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("students").select("id, first_name, last_name, class_id, classes(name)").order("first_name");
  if (error) throw error;
  const children = await Promise.all((data ?? []).map(toChildSummary));
  const read = await readIncidentIds(children.flatMap((c) => c.updateIds));
  return children.map(({ summary, updateIds }) => ({ ...summary, newUpdates: unreadIds(updateIds, read).length }));
}

export async function getChild(id: string): Promise<ChildSummary | null> {
  if (!isUuid(id)) return null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("students").select("id, first_name, last_name, class_id, classes(name)").eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? (await toChildSummary(data)).summary : null;
}
