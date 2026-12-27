"use server";

import { after } from "next/server";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { revalidatePath } from "@/lib/revalidate";
import { createServerSupabase } from "@/lib/supabase/server";
import { messageSchema } from "./schemas";
import { sendContactAlerts } from "./send-contact-alerts";

/** One conversation: a learner and one of their parents. */
export type ThreadKey = { studentId: string; parentId: string };

function validKey(k: ThreadKey): boolean {
  return !!k && typeof k.studentId === "string" && typeof k.parentId === "string" && isUuid(k.studentId) && isUuid(k.parentId);
}

function refresh() {
  revalidatePath("/teacher", "layout");
  revalidatePath("/parent", "layout");
}

/** The database decides who may write in this conversation, and limits how often. */
export async function sendMessage(key: ThreadKey, body: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher", "parent");
  if (isActionFailure(caller)) return caller;
  if (!validKey(key)) return fail("You do not have permission to do that.");
  const parsed = messageSchema.safeParse({ body });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { data: id, error } = await supabase.rpc("send_message", {
    p_student: key.studentId,
    p_parent: key.parentId,
    p_body: parsed.data.body,
  });
  if (error) return fromDbError(error);
  after(() => sendContactAlerts("message", id));
  refresh();
  return ok(null);
}

/** Marks messages read up to `lastId`, the newest one on screen, so later arrivals stay unread. */
export async function markThreadRead(key: ThreadKey, lastId: string): Promise<ActionResult<null>> {
  const caller = await requireActionRole("teacher", "parent");
  if (isActionFailure(caller)) return caller;
  if (!validKey(key) || typeof lastId !== "string" || !isUuid(lastId)) return fail("You do not have permission to do that.");
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("mark_messages_read", { p_student: key.studentId, p_parent: key.parentId, p_until: lastId });
  if (error) return fromDbError(error);
  refresh();
  return ok(null);
}
