import { redirect } from "next/navigation";
import { getCaller } from "@/lib/auth";
import { twoFactorUrl } from "@/lib/routing";
import { PasswordForm } from "../set-password/password-form";

export default async function ResetPage() {
  const caller = await getCaller();
  // Supabase refuses a password change until the account's second factor has been checked.
  if (caller?.twoFactorPending && caller.user.factors?.some((f) => f.status === "verified")) redirect(twoFactorUrl("/auth/reset"));
  return <PasswordForm title="Choose a new password" blurb="Use at least 10 characters." />;
}
