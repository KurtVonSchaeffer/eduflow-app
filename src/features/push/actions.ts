"use server";

import { fail, fromDbError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { endpointSchema, subscriptionSchema } from "./schemas";

/** Sends the caller's alerts to this device too. A shared device moves to whoever turned it on last. */
export async function saveSubscription(subscription: unknown): Promise<ActionResult<null>> {
  const caller = await requireActionRole("parent", "teacher", "admin");
  if (isActionFailure(caller)) return caller;
  const parsed = subscriptionSchema.safeParse(subscription);
  if (!parsed.success) return fail("This browser's notifications are not supported.");
  const { endpoint, keys } = parsed.data;
  const { error } = await createAdminSupabase()
    .from("push_subscriptions")
    .upsert(
      // Alerts go to a person's newest devices, so turning one on again makes it the newest.
      { profile_id: caller.id, endpoint, p256dh: keys.p256dh, auth: keys.auth, created_at: new Date().toISOString() },
      { onConflict: "endpoint" },
    );
  return error ? fromDbError(error) : ok(null);
}

export async function removeSubscription(endpoint: unknown): Promise<ActionResult<null>> {
  const caller = await requireActionRole("parent", "teacher", "admin");
  if (isActionFailure(caller)) return caller;
  const parsed = endpointSchema.safeParse(endpoint);
  if (!parsed.success) return fail("This browser's notifications are not supported.");
  const { error } = await createAdminSupabase().from("push_subscriptions").delete().eq("endpoint", parsed.data).eq("profile_id", caller.id);
  return error ? fromDbError(error) : ok(null);
}
