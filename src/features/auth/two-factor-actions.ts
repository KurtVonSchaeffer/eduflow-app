"use server";

import { redirect } from "next/navigation";
import { fail, fromZodError, ok, SESSION_EXPIRED, type ActionResult } from "@/lib/action-result";
import { getCaller } from "@/lib/auth";
import { roleHome } from "@/lib/routing";
import { createServerSupabase } from "@/lib/supabase/server";
import { claimAttempt, releaseAttempt, TWO_FACTOR_LIMIT } from "./attempt-limits";
import { safeNext, twoFactorSchema } from "./schemas";

const TRY_AGAIN = "Something went wrong. Please try again.";

/** First sign-in: creates the secret that the administrator adds to their authenticator app. */
export async function startTwoFactorSetup(): Promise<ActionResult<{ qrCode: string; secret: string }>> {
  const caller = await getCaller();
  if (!caller?.twoFactorPending) return fail(SESSION_EXPIRED);
  const factors = caller.user.factors ?? [];
  if (factors.some((f) => f.status === "verified")) return fail("Two-factor sign-in is already set up. Reload this page.");

  const supabase = await createServerSupabase();
  for (const unfinished of factors) await supabase.auth.mfa.unenroll({ factorId: unfinished.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: "EduFlow" });
  if (error) {
    console.error("two-factor enroll failed", error.code, error.message);
    return fail(TRY_AGAIN);
  }
  return ok({ qrCode: data.totp.qr_code, secret: data.totp.secret });
}

/** Checks a code. The first correct one also completes setup. */
export async function confirmTwoFactor(_prev: ActionResult<null> | null, form: FormData): Promise<ActionResult<null>> {
  const parsed = twoFactorSchema.safeParse({ code: form.get("code") });
  if (!parsed.success) return fromZodError(parsed.error);

  const caller = await getCaller();
  if (!caller?.profile) return fail(SESSION_EXPIRED);
  const { profile, user } = caller;
  const factor = user.factors?.find((f) => f.status === "verified") ?? user.factors?.[0];
  if (!factor) return fail("Set up your authenticator app first.");

  const attempt = await claimAttempt(TWO_FACTOR_LIMIT, profile.email);
  if (!attempt) return fail(TWO_FACTOR_LIMIT.message);

  const supabase = await createServerSupabase();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: parsed.data.code });
  if (error?.code === "mfa_verification_failed") return fail("That code is not right. Enter the newest code from your app.");
  await releaseAttempt(attempt);
  if (error) {
    console.error("two-factor verify failed", error.code, error.message);
    return fail(TRY_AGAIN);
  }
  redirect(safeNext(form.get("next")) ?? roleHome(profile.role));
}
