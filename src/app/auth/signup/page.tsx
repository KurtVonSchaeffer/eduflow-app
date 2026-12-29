"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AuthShell, TextLink } from "@/components/auth/auth-shell";
import { Captcha } from "@/components/auth/captcha";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { signUpParent } from "@/features/auth/actions";
import { AcceptPrivacy } from "@/features/privacy/components/AcceptPrivacy";

export default function SignupPage() {
  const [state, formAction, loading] = useActionState(signUpParent, null);
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;
  // Field errors show under their field; anything else (or a field we don't render) goes in the form error.
  const shown = ["fullName", "email", "password", "code", "acceptPrivacy"];
  const stray = fieldErrors && Object.entries(fieldErrors).find(([k]) => !shown.includes(k))?.[1]?.[0];
  const error = state && !state.ok ? (stray ?? (fieldErrors ? undefined : state.error)) : undefined;

  if (state?.ok) {
    return (
      <AuthShell title="Check your email" tone="mint" illustration="check">
        <p className="text-sm leading-relaxed text-ink-muted">
          Your parent account has been created and linked to your child. We&apos;ve sent a confirmation link to{" "}
          <span className="font-semibold text-ink">{state.data.email}</span> &mdash; open it to activate your account, then sign in.
        </p>
        <Button asChild fullWidth size="lg" className="mt-6">
          <Link href="/auth/login">Go to sign in</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your parent account"
      subtitle="Use the link code your child's school gave you."
      tone="peach"
      illustration="star"
      footer={<>Already have an account? <TextLink href="/auth/login">Sign in</TextLink></>}
    >
      <form action={formAction} className="flex flex-col gap-4">
        <Field label="Full name" error={fieldErrors?.fullName?.[0]}>
          <Input name="fullName" required autoComplete="name" placeholder="E.g. Nomsa Dlamini" />
        </Field>
        <Field label="Email" error={fieldErrors?.email?.[0]}>
          <Input name="email" type="email" required autoComplete="email" placeholder="name@example.com" />
        </Field>
        <Field label="Password" hint="At least 10 characters." error={fieldErrors?.password?.[0]}>
          <Input name="password" type="password" required autoComplete="new-password" placeholder="••••••••••" />
        </Field>
        <Field label="Learner link code" hint="Your school office gives each family a one-time code." error={fieldErrors?.code?.[0]}>
          <Input name="code" required autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="done" placeholder="ABC-123-456" className="font-mono tracking-widest" />
        </Field>
        <AcceptPrivacy error={fieldErrors?.acceptPrivacy?.[0]} />
        <Captcha resetKey={state} />
        <FormError message={error} />
        <Button type="submit" fullWidth size="lg" loading={loading}>
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
