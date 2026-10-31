import "server-only";
import { redirect } from "next/navigation";
import { fail, SESSION_EXPIRED, type ActionFailure } from "@/lib/action-result";
import type { Profile, Role } from "@/lib/roles";
import { roleHome } from "@/lib/routing";
import { createServerSupabase } from "@/lib/supabase/server";

export type { Profile, Role };
export { roleHome };

export async function getProfile(): Promise<Profile | null> {
  const supabase = await createServerSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return null;
  const { data } = await supabase.from("profiles").select("*").eq("id", userData.user.id).maybeSingle();
  return data ?? null;
}

export async function requireRole(role: Role, ...more: Role[]): Promise<Profile> {
  const roles = [role, ...more];
  const supabase = await createServerSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) redirect("/auth/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userData.user.id).maybeSingle();
  if (!profile || profile.status !== "active") redirect("/auth/login?error=inactive");
  if (!roles.includes(profile.role)) redirect(roleHome(profile.role));
  return profile;
}

export async function requireActionRole(
  role: Role,
  ...more: Role[]
): Promise<Profile | ActionFailure> {
  const roles = [role, ...more];
  const supabase = await createServerSupabase();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) return fail(SESSION_EXPIRED);
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", userData.user.id).maybeSingle();
  if (!profile || profile.status !== "active" || !roles.includes(profile.role)) {
    return fail("You do not have permission to do that.");
  }
  return profile;
}
