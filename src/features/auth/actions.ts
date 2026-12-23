"use server";

import type { EmailOtpType } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { viewOnlyFailure } from "@/features/schools/view-only";
import { fail, fromZodError, ok, SESSION_EXPIRED, type ActionResult } from "@/lib/action-result";
import { hashIp } from "@/lib/ip";
import { INVALID_LINK_CODE } from "@/lib/link-code";
import { needsTwoFactor, type Role } from "@/lib/roles";
import { PRIVACY_VERSION } from "@/features/privacy/policy";
import { roleHome, twoFactorUrl } from "@/lib/routing";
import { publicEnv } from "@/lib/env";
import { PRIVACY_NOTICE_VERSION } from "@/features/privacy/notice";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { claimAttempt, releaseAttempt, RESET_LIMIT, SIGN_IN_LIMIT } from "./attempt-limits";
import {
  CAPTCHA_FAILED,
  captchaTokenFrom,
  forgotSchema,
  safeNext,
  setPasswordSchema,
  SIGN_IN_UNAVAILABLE,
  signInErrorMessage,
  signInSchema,
  signUpParentSchema,
} from "./schemas";

const NOT_ACTIVE = "Your account is not active. Contact your school administrator.";
const EXISTING_ACCOUNT = "We could not create your account. If you already have one, sign in instead.";

/** Where to go after the password step: administrators still have to enter a code. */
function afterPassword(role: Role, next: string): string {
  return needsTwoFactor(role, null) ? twoFactorUrl(next) : next;
}

export async function signIn(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return fromZodError(parsed.error);

  const attempt = await claimAttempt(SIGN_IN_LIMIT, parsed.data.email);
  if (!attempt) return fail(SIGN_IN_LIMIT.message);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithPassword({
    ...parsed.data,
    options: { captchaToken: captchaTokenFrom(form) },
  });
  if (error?.code === "captcha_failed") {
    await releaseAttempt(attempt); // otherwise bots failing the check could lock people out
    return fail(CAPTCHA_FAILED);
  }
  if (error?.code === "email_not_confirmed") {
    // Parents who missed the confirmation email get a fresh one instead of a dead end.
    await supabase.auth.resend({ type: "signup", email: parsed.data.email });
    return fail("Please confirm your email first. We've sent you a new confirmation link.");
  }
  // Only wrong passwords count, so a school sharing one address can all sign in.
  if (error?.code !== "invalid_credentials") await releaseAttempt(attempt);
  if (error) {
    if (error.code !== "invalid_credentials") console.error("signInWithPassword failed", error.code, error.status, error.message);
    return fail(signInErrorMessage(error));
  }

  const { data: profile, error: profileError } = await supabase.from("profiles").select("role, status").eq("id", data.user.id).maybeSingle();
  if (profileError) {
    console.error("sign-in profile lookup failed", profileError.message);
    await supabase.auth.signOut();
    return fail(SIGN_IN_UNAVAILABLE);
  }
  if (!profile || profile.status !== "active") {
    await supabase.auth.signOut();
    return fail(NOT_ACTIVE);
  }
  redirect(afterPassword(profile.role, safeNext(form.get("next")) ?? roleHome(profile.role)));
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
  const attempt = await claimAttempt(RESET_LIMIT, parsed.data.email);
  if (!attempt) return fail(RESET_LIMIT.message);

  const supabase = await createServerSupabase();
  const redirectTo = `${publicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/auth/reset`;
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo,
    captchaToken: captchaTokenFrom(form),
  });
  if (error?.code === "captcha_failed") {
    await releaseAttempt(attempt);
    return fail(CAPTCHA_FAILED);
  }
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
  redirect(afterPassword(profile.role, roleHome(profile.role)));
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
    acceptPrivacy: form.get("acceptPrivacy"),
  });
  if (!parsed.success) return fromZodError(parsed.error);
  const { fullName, email, password, code } = parsed.data;

  const admin = createAdminSupabase();
  const ipHash = hashIp(await headers());

  // 1. The code must be valid before any account exists (verify returns null on any failure).
  const { data: schoolId, error: verifyError } = await admin.rpc("verify_link_code", { p_code: code, p_ip_hash: ipHash });
  if (verifyError || !schoolId) return fail(INVALID_LINK_CODE);
  const viewOnly = await viewOnlyFailure(schoolId);
  if (viewOnly) return viewOnly;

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
      captchaToken: captchaTokenFrom(form),
    },
  });
  if (error?.code === "captcha_failed") return fail(CAPTCHA_FAILED);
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
  // Should this fail, the dashboard asks the parent to accept instead.
  const { error: privacyError } = await admin
    .from("guardianships")
    .update({ privacy_version: PRIVACY_VERSION, privacy_accepted_at: new Date().toISOString() })
    .eq("parent_id", userId);
  if (privacyError) console.error("could not record the accepted privacy policy", privacyError.message);
  const { data: learner } = await admin.from("students").select("school_id").eq("id", studentId).single();
  if (learner) {
    const { error: consentError } = await admin.from("learner_consents").insert({
      school_id: learner.school_id,
      student_id: studentId,
      guardian_id: userId,
      recorded_by: userId,
      notice_version: PRIVACY_NOTICE_VERSION,
    });
    if (consentError) {
      console.error("could not record learner consent", consentError.message);
      await admin.from("guardianships").delete().eq("parent_id", userId);
      await admin.auth.admin.deleteUser(userId);
      return fail("Something went wrong. Please try again.");
    }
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
