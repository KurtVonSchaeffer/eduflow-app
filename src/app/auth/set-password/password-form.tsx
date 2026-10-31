"use client";

import { useActionState } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { setPassword } from "@/features/auth/actions";

export function PasswordForm({ title, blurb }: { title: string; blurb: string }) {
  const [state, action, pending] = useActionState(setPassword, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <AuthShell title={title} subtitle={blurb} tone="lavender" illustration="shield">
      <form action={action} className="flex flex-col gap-4">
        <Field label="New password" error={fe?.password?.[0]} hint="At least 10 characters.">
          <Input name="password" type="password" required minLength={10} autoComplete="new-password" />
        </Field>
        <Field label="Confirm password" error={fe?.confirm?.[0]}>
          <Input name="confirm" type="password" required autoComplete="new-password" />
        </Field>
        <FormError message={state && !state.ok && !fe ? state.error : undefined} />
        <Button type="submit" fullWidth size="lg" loading={pending}>
          Set password
        </Button>
      </form>
    </AuthShell>
  );
}
