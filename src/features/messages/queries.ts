import "server-only";
import { isUuid } from "@/lib/ids";
import { createServerSupabase } from "@/lib/supabase/server";

export type Thread = {
  studentId: string;
  studentName: string;
  parentId: string;
  parentName: string;
  lastBody: string | null;
  lastAt: string | null;
  unread: number;
};

export type Message = { id: string; body: string; senderName: string; fromParent: boolean; createdAt: string };

/** The caller's school lets class teachers and parents contact each other directly. */
export async function isDirectContactOn(): Promise<boolean> {
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("direct_contact_on");
  if (error) throw error;
  return !!data;
}

/**
 * Conversations the caller can see, latest first, then those nobody has written in yet
 * (teachers: parents of their own learners; parents: their children; admins: the school).
 */
export async function listThreads(studentId?: string): Promise<Thread[]> {
  if (studentId !== undefined && !isUuid(studentId)) return [];
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("message_threads", { p_student: studentId });
  if (error) throw error;
  return (data ?? []).map((t) => ({
    studentId: t.student_id,
    studentName: t.student_name,
    parentId: t.parent_id,
    parentName: t.parent_name,
    lastBody: t.last_body ?? null,
    lastAt: t.last_at ?? null,
    unread: t.unread,
  }));
}

export async function getThread(studentId: string, parentId: string): Promise<Thread | null> {
  return (await listThreads(studentId)).find((t) => t.parentId === parentId) ?? null;
}

/** The newest 200 messages of one conversation, oldest first (RLS decides who may read it). */
export async function listMessages(studentId: string, parentId: string): Promise<Message[]> {
  if (!isUuid(studentId) || !isUuid(parentId)) return [];
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("messages")
    .select("id, body, sender_name, from_parent, created_at")
    .eq("student_id", studentId)
    .eq("parent_id", parentId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? [])
    .map((m) => ({ id: m.id, body: m.body, senderName: m.sender_name, fromParent: m.from_parent, createdAt: m.created_at }))
    .reverse();
}

/**
 * The Messages nav item. Shown while contact is on, and afterwards while there are conversations to
 * read back. Counting from the threads keeps the badge to messages the caller can open.
 */
export async function getMessagesNav(): Promise<{ show: boolean; unread: number }> {
  const [contactOn, threads] = await Promise.all([isDirectContactOn(), listThreads()]);
  return { show: contactOn || threads.some((t) => t.lastAt), unread: threads.reduce((sum, t) => sum + t.unread, 0) };
}
