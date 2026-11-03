"use server";

import { headers } from "next/headers";
import { revalidatePath } from "@/lib/revalidate";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import { contactEmail, emailEnv, publicEnv } from "@/lib/env";
import { isUuid } from "@/lib/ids";
import { hashIp } from "@/lib/ip";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { demoRequestSchema, isHoneypotFilled, LEARNER_BAND_LABEL, type DemoRequestInput } from "./schemas";

const RATE_LIMITED = "We've received several requests already. Please try again later.";

function notificationText(v: DemoRequestInput): string {
  return [
    `School: ${v.schoolName}`,
    `Name: ${v.fullName} (${v.role})`,
    `Email: ${v.email}`,
    `Phone: ${v.phone ?? "—"}`,
    `Learners: ${LEARNER_BAND_LABEL[v.learnerBand]}`,
    "",
    v.message ?? "(no message)",
    "",
    `Manage requests: ${publicEnv().NEXT_PUBLIC_SITE_URL}/super-admin/demo-requests`,
  ].join("\n");
}

/** Public form: stores a demo request, then emails the owner. Saving never depends on email delivery. */
export async function submitDemoRequest(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const parsed = demoRequestSchema.safeParse({
    fullName: form.get("fullName"),
    role: form.get("role"),
    schoolName: form.get("schoolName"),
    email: form.get("email"),
    phone: form.get("phone"),
    learnerBand: form.get("learnerBand"),
    message: form.get("message"),
    consent: form.get("consent") ?? undefined,
  });
  if (!parsed.success) return fromZodError(parsed.error);

  // Bots that fill the hidden field get the normal success response and nothing is stored.
  if (isHoneypotFilled(form)) {
    console.warn("demo request honeypot triggered; discarded");
    return ok(null);
  }

  // Rate limits and the insert run in one locked database step (submit_demo_request).
  const v = parsed.data;
  const { data: outcome, error } = await createAdminSupabase().rpc("submit_demo_request", {
    p_full_name: v.fullName,
    p_role: v.role,
    p_school_name: v.schoolName,
    p_email: v.email,
    p_phone: v.phone ?? "", // stored as NULL when empty
    p_learner_band: v.learnerBand,
    p_message: v.message ?? "",
    p_ip_hash: hashIp(await headers()),
  });
  if (error) {
    console.error("demo request insert failed", error);
    return fail("Something went wrong. Please try again.");
  }
  if (outcome === "rate_limited") {
    const contact = contactEmail();
    return fail(`${RATE_LIMITED}${contact ? ` You can also email us at ${contact}.` : ""}`);
  }

  const env = emailEnv();
  if (env) await sendEmail({ to: env.to, subject: `New demo request: ${v.schoolName}`, text: notificationText(v) });
  return ok(null);
}

const NO_PERMISSION = "You do not have permission to do that.";

/** Super-admin updates a request's status and/or internal note (RLS + column grants enforce the rest). */
export async function updateDemoRequest(
  id: string,
  patch: { status?: "new" | "contacted" | "closed"; internalNote?: string },
): Promise<ActionResult<null>> {
  const caller = await requireActionRole("super_admin");
  if (isActionFailure(caller)) return caller;
  if (!isUuid(id)) return fail(NO_PERMISSION);
  const update: { status?: "new" | "contacted" | "closed"; internal_note?: string | null } = {};
  if (patch.status) update.status = patch.status;
  if (patch.internalNote !== undefined) update.internal_note = patch.internalNote.trim().slice(0, 2000) || null;
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.from("demo_requests").update(update).eq("id", id).select("id");
  if (error) return fromDbError(error);
  if (!data?.length) return fail(NO_PERMISSION);
  revalidatePath("/super-admin", "layout");
  return ok(null);
}
