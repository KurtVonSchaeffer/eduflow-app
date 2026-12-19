"use client";

import { useActionState } from "react";
import { AuthShell, TextLink } from "@/components/auth/auth-shell";
import { Captcha } from "@/components/auth/captcha";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { requestPasswordReset } from "@/features/auth/actions";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestPasswordReset, null);
  return (
    <AuthShell
      title="Reset password"
      subtitle="Enter your email and we will send you a reset link."
      tone="sky"
      illustration="lock"
      footer={<TextLink href="/auth/login">Back to sign in</TextLink>}
    >
      {state?.ok ? (
        <p role="status" className="rounded-field bg-success-soft px-4 py-3 text-sm font-medium text-success">
          If an account exists for that email, a reset link is on its way.
        </p>
      ) : (
        <form action={action} className="flex flex-col gap-4">
          <Field label="Email">
            <Input name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
          </Field>
          <Captcha resetKey={state} />
          <FormError message={state && !state.ok ? (state.fieldErrors?.email?.[0] ?? state.error) : undefined} />
          <Button type="submit" fullWidth size="lg" loading={pending}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
