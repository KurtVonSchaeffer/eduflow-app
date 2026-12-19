import "server-only";
import { headers } from "next/headers";
import { hashEmail, hashIp } from "@/lib/ip";
import { createAdminSupabase } from "@/lib/supabase/admin";

// Failed sign-ins, wrong codes and reset requests, per client address and per account. Supabase Auth sees only
// this server's address, so it cannot throttle individual visitors.
export type Limit = { kind: "sign_in" | "reset" | "two_factor"; windowSeconds: number; perIp: number; perEmail: number; message: string };
export const SIGN_IN_LIMIT: Limit = {
  kind: "sign_in", windowSeconds: 15 * 60, perIp: 30, perEmail: 10,
  message: "Too many sign-in attempts. Please wait 15 minutes and try again.",
};
export const RESET_LIMIT: Limit = {
  kind: "reset", windowSeconds: 60 * 60, perIp: 10, perEmail: 3,
  message: "Too many reset requests. Please wait an hour and try again.",
};

export const TWO_FACTOR_LIMIT: Limit = {
  kind: "two_factor", windowSeconds: 15 * 60, perIp: 30, perEmail: 5,
  message: "Too many wrong codes. Please wait 15 minutes and try again.",
};

/** Counts this attempt against both limits; null when over a limit or when the check fails (fail closed). */
export async function claimAttempt(limit: Limit, email: string): Promise<number[] | null> {
  const { data, error } = await createAdminSupabase().rpc("claim_attempt", {
    p_buckets: [`${limit.kind}:ip:${hashIp(await headers())}`, `${limit.kind}:email:${hashEmail(email)}`],
    p_max: [limit.perIp, limit.perEmail],
    p_window_seconds: limit.windowSeconds,
  });
  if (error) console.error("attempt limit check failed", limit.kind, error.message);
  return data;
}

export async function releaseAttempt(ids: number[]): Promise<void> {
  const { error } = await createAdminSupabase().rpc("release_attempt", { p_ids: ids });
  if (error) console.error("release attempt failed", error.message);
}
