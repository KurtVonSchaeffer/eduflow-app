"use server";

import type { EmailOtpType } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { fail, fromZodError, ok, SESSION_EXPIRED, type ActionResult } from "@/lib/action-result";
import { hashEmail, hashIp } from "@/lib/ip";
import { INVALID_LINK_CODE } from "@/lib/link-code";
import { roleHome } from "@/lib/routing";
import { publicEnv } from "@/lib/env";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { forgotSchema, safeNext, setPasswordSchema, signInSchema, signUpParentSchema } from "./schemas";

const NOT_ACTIVE = "Your account is not active. Contact your school administrator.";
const EXISTING_ACCOUNT = "We could not create your account. If you already have one, sign in instead.";

// Failed sign-ins and reset requests, per client address and per account. Supabase Auth sees only
// this server's address, so it cannot throttle individual visitors.
type Limit = { kind: "sign_in" | "reset"; windowSeconds: number; perIp: number; perEmail: number; message: string };
const SIGN_IN_LIMIT: Limit = {
  kind: "sign_in", windowSeconds: 15 * 60, perIp: 30, perEmail: 10,
  message: "Too many sign-in attempts. Please wait 15 minutes and try again.",
};
const RESET_LIMIT: Limit = {
  kind: "reset", windowSeconds: 60 * 60, perIp: 10, perEmail: 3,
  message: "Too many reset requests. Please wait an hour and try again.",
};

async function attemptBuckets(limit: Limit, email: string): Promise<[string, string]> {
  return [`${limit.kind}:ip:${hashIp(await headers())}`, `${limit.kind}:email:${hashEmail(email)}`];
}

/** True when either bucket is over its limit; also true (fail closed) when the check itself fails. */
async function overLimit(limit: Limit, [ipBucket, emailBucket]: [string, string]): Promise<boolean> {
  const admin = createAdminSupabase();
  const checks = await Promise.all([
    admin.rpc("attempts_exceeded", { p_bucket: ipBucket, p_max: limit.perIp, p_window_seconds: limit.windowSeconds }),
    admin.rpc("attempts_exceeded", { p_bucket: emailBucket, p_max: limit.perEmail, p_window_seconds: limit.windowSeconds }),
  ]);
  const failed = checks.find((c) => c.error);
  if (failed) {
    console.error("attempt limit check failed", limit.kind, failed.error?.message);
    return true;
  }
  return checks.some((c) => c.data === true);
}

async function recordAttempt(buckets: [string, string]): Promise<void> {
  const { error } = await createAdminSupabase().rpc("record_attempts", { p_buckets: buckets });
  if (error) console.error("record attempt failed", error.message);
}

export async function signIn(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return fromZodError(parsed.error);

  const buckets = await attemptBuckets(SIGN_IN_LIMIT, parsed.data.email);
  if (await overLimit(SIGN_IN_LIMIT, buckets)) return fail(SIGN_IN_LIMIT.message);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error?.code === "email_not_confirmed") {
    // Parents who missed the confirmation email get a fresh one instead of a dead end.
    await supabase.auth.resend({ type: "signup", email: parsed.data.email });
    return fail("Please confirm your email first. We've sent you a new confirmation link.");
  }
  if (error || !data.user) {
    if (error?.code === "invalid_credentials") await recordAttempt(buckets);
    return fail("Incorrect email or password.");
  }

  const { data: profile } = await supabase.from("profiles").select("role, status").eq("id", data.user.id).maybeSingle();
  if (!profile || profile.status !== "active") {
    await supabase.auth.signOut();
    return fail(NOT_ACTIVE);
  }
  redirect(safeNext(form.get("next")) ?? roleHome(profile.role));
}

export async function signOut(): Promise<void> {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/auth/login");
}

export async function requestPasswordReset(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const parsed = forgotSchema.safeParse({ email: form.get("email") });
  if (!parsed.success) return fromZodError(parsed.error);
  const buckets = await attemptBuckets(RESET_LIMIT, parsed.data.email);
  if (await overLimit(RESET_LIMIT, buckets)) return fail(RESET_LIMIT.message);
  await recordAttempt(buckets);

  const supabase = await createServerSupabase();
  const redirectTo = `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/auth/reset`;
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo });
  if (error) console.error("resetPasswordForEmail failed", error.message);
  return ok(null); // never reveal whether the account exists
}

export async function setPassword(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const parsed = setPasswordSchema.safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return fail(SESSION_EXPIRED);
  const user = userData.user;

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(error.message);

  // Accepting an invite activates only the caller's own, still-invited profile.
  const admin = createAdminSupabase();
  const { error: activateError } = await admin
    .from("profiles")
    .update({ status: "active" })
    .eq("id", user.id)
    .eq("status", "invited");
  if (activateError) {
    console.error("activate profile failed", activateError);
    return fail("Something went wrong. Please try again.");
  }

  const { data: profile } = await supabase.from("profiles").select("role, status").eq("id", user.id).maybeSingle();
  if (!profile || profile.status !== "active") {
    await supabase.auth.signOut();
    return fail(NOT_ACTIVE);
  }
  redirect(roleHome(profile.role));
}

export async function signUpParent(
  _prev: ActionResult<{ email: string }> | null,
  form: FormData,
): Promise<ActionResult<{ email: string }>> {
  const parsed = signUpParentSchema.safeParse({
    fullName: form.get("fullName"),
    email: form.get("email"),
    password: form.get("password"),
    code: form.get("code"),
  });
  if (!parsed.success) return fromZodError(parsed.error);
  const { fullName, email, password, code } = parsed.data;

  const admin = createAdminSupabase();
  const ipHash = hashIp(await headers());

  // 1. The code must be valid before any account exists (verify returns null on any failure).
  const { data: schoolId, error: verifyError } = await admin.rpc("verify_link_code", { p_code: code, p_ip_hash: ipHash });
  if (verifyError || !schoolId) return fail(INVALID_LINK_CODE);

  // 2. Never touch an existing account (confirmed or not, any role). Emails are stored lowercase.
  const { data: existing } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
  if (existing) return fail(EXISTING_ACCOUNT);

  // 3. Create the auth user; Supabase emails the confirmation link (supabase/templates/confirmation.html).
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/parent/dashboard`,
      data: { full_name: fullName },
    },
  });
  // An existing email comes back as an error or as a user with no identities; never touch that account.
  if (error || !data.user || (data.user.identities?.length ?? 0) === 0) return fail(EXISTING_ACCOUNT);
  const userId = data.user.id;

  // 4. Profile + guardianship; undo the auth user if either fails so no orphan is left behind.
  const { error: profileError } = await admin
    .from("profiles")
    .insert({ id: userId, school_id: schoolId, role: "parent", full_name: fullName, email, status: "active" });
  // A profile already exists for this user id: the account predates this request, so never delete it.
  if (profileError?.code === "23505") return fail(EXISTING_ACCOUNT);
  const { data: studentId, error: redeemError } = profileError
    ? { data: null, error: profileError }
    : await admin.rpc("redeem_link_code", { p_code: code, p_parent: userId, p_ip_hash: ipHash });
  if (redeemError || !studentId) {
    if (redeemError) console.error("parent signup failed after user creation", redeemError);
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
    if (deleteError) console.error("could not remove auth user after failed signup", userId, deleteError);
    return fail(redeemError ? "Something went wrong. Please try again." : INVALID_LINK_CODE);
  }
  return ok({ email });
}

const EMAIL_LINK_TYPES: EmailOtpType[] = ["invite", "recovery", "signup"];

/** Verifies an emailed token hash (from /auth/confirm) and signs the user in. */
export async function verifyEmailLink(form: FormData): Promise<void> {
  const tokenHash = form.get("token_hash");
  const type = form.get("type") as EmailOtpType | null;
  if (typeof tokenHash === "string" && type && EMAIL_LINK_TYPES.includes(type)) {
    const supabase = await createServerSupabase();
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
    if (!error) redirect(safeNext(form.get("next")) ?? "/");
  }
  redirect("/auth/login?error=link");
}
