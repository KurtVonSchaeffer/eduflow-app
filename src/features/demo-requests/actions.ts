"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { fail, fromDbError, fromZodError, isActionFailure, ok, type ActionResult } from "@/lib/action-result";
import { requireActionRole } from "@/lib/auth";
import { sendEmail } from "@/lib/email";
import { emailEnv, publicEnv } from "@/lib/env";
import { isUuid } from "@/lib/ids";
import { hashIp } from "@/lib/ip";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { demoRequestSchema, isHoneypotFilled, LEARNER_BAND_LABEL, type DemoRequestInput } from "./schemas";

const PER_CLIENT_PER_HOUR = 3;
const SITE_WIDE_PER_HOUR = 50;
const RATE_LIMITED = "We've received several requests already. Please try again later or email us.";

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
  if (isHoneypotFilled(form)) return ok(null);

  const admin = createAdminSupabase();
  const ipHash = hashIp(await headers());
  const since = new Date(Date.now() - 60 * 60_000).toISOString();
  const count = { count: "exact" as const, head: true };
  const [mine, all] = await Promise.all([
    admin.from("demo_requests").select("id", count).eq("ip_hash", ipHash).gte("created_at", since),
    admin.from("demo_requests").select("id", count).gte("created_at", since),
  ]);
  if ((mine.count ?? 0) >= PER_CLIENT_PER_HOUR || (all.count ?? 0) >= SITE_WIDE_PER_HOUR) return fail(RATE_LIMITED);

  const v = parsed.data;
  const { error } = await admin.from("demo_requests").insert({
    full_name: v.fullName,
    role: v.role,
    school_name: v.schoolName,
    email: v.email,
    phone: v.phone ?? null,
    learner_band: v.learnerBand,
    message: v.message ?? null,
    consented_at: new Date().toISOString(),
    ip_hash: ipHash,
  });
  if (error) {
    console.error("demo request insert failed", error);
    return fail("Something went wrong. Please try again.");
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
