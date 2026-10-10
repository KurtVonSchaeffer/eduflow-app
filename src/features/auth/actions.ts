"use server";

import { redirect } from "next/navigation";
import { fail, fromZodError, ok, SESSION_EXPIRED, type ActionResult } from "@/lib/action-result";
import { roleHome } from "@/lib/routing";
import { publicEnv } from "@/lib/env";
import { createAdminSupabase } from "@/lib/supabase/admin";
import { createServerSupabase } from "@/lib/supabase/server";
import { forgotSchema, safeNext, setPasswordSchema, signInSchema } from "./schemas";

const NOT_ACTIVE = "Your account is not active. Contact your school administrator.";

export async function signIn(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const parsed = signInSchema.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return fromZodError(parsed.error);

  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error || !data.user) return fail("Incorrect email or password.");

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
