"use client";

import { useActionState } from "react";
import { AuthShell, TextLink } from "@/components/auth/auth-shell";
import { Captcha } from "@/components/auth/captcha";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { signIn } from "@/features/auth/actions";

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, formAction, pending] = useActionState(signIn, null);
  const error = state && !state.ok ? state.error : notice;

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your school's EduFlow."
      tone="mint"
      illustration="book"
      footer={<>Don&apos;t have an account yet? <TextLink href="/auth/signup">Sign up with a link code</TextLink></>}
    >
      <form action={formAction} className="flex flex-col gap-4">
        {next && <input type="hidden" name="next" value={next} />}
        <Field label="Email">
          <Input type="email" name="email" placeholder="you@example.com" autoComplete="email" required />
        </Field>
        <Field label="Password">
          <Input type="password" name="password" placeholder="••••••••••" autoComplete="current-password" required />
        </Field>
        <div className="-mt-1 flex justify-end">
          <TextLink href="/auth/forgot">Forgot password?</TextLink>
        </div>
        <Captcha resetKey={state} />
        <FormError message={error} />
        <Button type="submit" fullWidth size="lg" loading={pending}>
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}
