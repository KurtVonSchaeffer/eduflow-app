import "server-only";
import type { User } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { cache } from "react";
import { fail, SESSION_EXPIRED, type ActionFailure } from "@/lib/action-result";
import { needsTwoFactor, type Profile, type Role } from "@/lib/roles";
import { roleHome, TWO_FACTOR_PATH } from "@/lib/routing";
import { createServerSupabase } from "@/lib/supabase/server";

export type { Profile, Role };
export { roleHome };

export type Caller = { user: User; profile: Profile | null; twoFactorPending: boolean };

/** The signed-in user, including administrators who still have to enter their two-factor code. Looked up once per page. */
export const getCaller = cache(async (): Promise<Caller | null> => {
  const supabase = await createServerSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const [{ data: profile }, { data: assurance }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userData.user.id).maybeSingle(),
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
  ]);
  return {
    user: userData.user,
    profile,
    twoFactorPending: !!profile && needsTwoFactor(profile.role, assurance?.currentLevel),
  };
});

/** The caller's profile; null when signed out or when a two-factor code is still due. */
export async function getProfile(): Promise<Profile | null> {
  const caller = await getCaller();
  return caller && !caller.twoFactorPending ? caller.profile : null;
}

export async function requireRole(role: Role, ...more: Role[]): Promise<Profile> {
  const caller = await getCaller();
  if (!caller) redirect("/auth/login");
  const { profile, twoFactorPending } = caller;
  if (!profile || profile.status !== "active") redirect("/auth/login?error=inactive");
  if (twoFactorPending) redirect(TWO_FACTOR_PATH);
  if (![role, ...more].includes(profile.role)) redirect(roleHome(profile.role));
  return profile;
}

export async function requireActionRole(
  role: Role,
  ...more: Role[]
): Promise<Profile | ActionFailure> {
  const caller = await getCaller();
  if (!caller) return fail(SESSION_EXPIRED);
  const { profile, twoFactorPending } = caller;
  if (!profile || profile.status !== "active" || twoFactorPending || ![role, ...more].includes(profile.role)) {
    return fail("You do not have permission to do that.");
  }
  return profile;
}
