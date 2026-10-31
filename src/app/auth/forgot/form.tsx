"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/ui/legacy-button";
import { Input } from "@/components/ui/legacy-input";
import { requestPasswordReset } from "@/features/auth/actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  return (
    <main className="min-h-screen flex items-center justify-center p-8 bg-surface">
      <div className="w-full max-w-md space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tighter text-on-surface font-headline">Reset password</h1>
          <p className="text-on-surface-variant font-medium text-sm">Enter your email and we will send you a reset link.</p>
        </div>
        {state?.ok ? (
          <p role="status" className="p-3 bg-surface-container rounded-lg text-sm font-bold">
            If an account exists for that email, a reset link is on its way.
          </p>
        ) : (
          <form action={action} className="space-y-6">
            <Input label="Email" name="email" type="email" required autoComplete="email" />
            {state && !state.ok && (
              <div role="alert" className="p-3 bg-error-container text-on-error-container rounded-lg text-xs font-bold">
                {state.fieldErrors?.email?.[0] ?? state.error}
              </div>
            )}
            <Button type="submit" fullWidth loading={pending}>
              Send reset link
            </Button>
          </form>
        )}
        <Link href="/auth/login" className="text-xs font-bold text-primary hover:underline">
          Back to sign in
        </Link>
      </div>
    </main>
  );
}
