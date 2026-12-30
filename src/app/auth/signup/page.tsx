"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AuthShell, TextLink } from "@/components/auth/auth-shell";
import { Captcha } from "@/components/auth/captcha";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { signUpParent } from "@/features/auth/actions";
import { AcceptPrivacy } from "@/features/privacy/components/AcceptPrivacy";
import { LANGUAGES, type Language } from "@/lib/i18n";
import { LanguageProvider, useT } from "@/lib/i18n/client";

export default function SignupPage() {
  const [language, setLanguage] = useState<Language>("en");
  return (
    <LanguageProvider language={language}>
      <Signup onLanguage={setLanguage} />
    </LanguageProvider>
  );
}

function Signup({ onLanguage }: { onLanguage: (language: Language) => void }) {
  const t = useT();
  const [state, formAction, loading] = useActionState(signUpParent, null);
  const fieldErrors = state && !state.ok ? state.fieldErrors : undefined;
  // Field errors show under their field; anything else (or a field we don't render) goes in the form error.
  const shown = ["fullName", "email", "password", "code", "acceptPrivacy"];
  const stray = fieldErrors && Object.entries(fieldErrors).find(([k]) => !shown.includes(k))?.[1]?.[0];
  const error = state && !state.ok ? (stray ?? (fieldErrors ? undefined : state.error)) : undefined;
  const fieldError = (name: string) => fieldErrors?.[name]?.[0] && t.message(fieldErrors[name][0]);

  if (state?.ok) {
    const [before, after] = t("Your parent account has been created and linked to your child. We've sent a confirmation link to {email}. Open it to activate your account, then sign in.", { email: "|" }).split("|");
    return (
      <AuthShell title={t("Check your email")} tone="mint" illustration="check">
        <p className="text-sm leading-relaxed text-ink-muted">
          {before}<span className="font-semibold text-ink">{state.data.email}</span>{after}
        </p>
        <Button asChild fullWidth size="lg" className="mt-6">
          <Link href="/auth/login">{t("Go to sign in")}</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t("Create your parent account")}
      subtitle={t("Use the link code your child's school gave you.")}
      tone="peach"
      illustration="star"
      footer={<>{t("Already have an account?")} <TextLink href="/auth/login">{t("Sign in")}</TextLink></>}
    >
      {/* Outside the form, which React resets after each try. */}
      <Field label="Language / Taal" className="mb-4">
        <Select value={t.language} onChange={(e) => onLanguage(e.target.value as Language)}>
          {LANGUAGES.map((l) => <option key={l.value} value={l.value} lang={l.value}>{l.label}</option>)}
        </Select>
      </Field>
      <form action={formAction} className="flex flex-col gap-4">
        <input type="hidden" name="language" value={t.language} />
        <Field label={t("Full name")} error={fieldError("fullName")}>
          <Input name="fullName" required autoComplete="name" placeholder={t("E.g. Nomsa Dlamini")} />
        </Field>
        <Field label={t("Email")} error={fieldError("email")}>
          <Input name="email" type="email" required autoComplete="email" placeholder="name@example.com" />
        </Field>
        <Field label={t("Password")} hint={t("At least 10 characters.")} error={fieldError("password")}>
          <Input name="password" type="password" required autoComplete="new-password" placeholder="••••••••••" />
        </Field>
        <Field label={t("Learner link code")} hint={t("Your school office gives each family a one-time code.")} error={fieldError("code")}>
          <Input name="code" required autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="done" placeholder="ABC-123-456" className="font-mono tracking-widest" />
        </Field>
        <AcceptPrivacy error={fieldError("acceptPrivacy")} />
        <Captcha resetKey={state} />
        <FormError message={error && t.message(error)} />
        <Button type="submit" fullWidth size="lg" loading={loading}>
          {t("Create account")}
        </Button>
      </form>
    </AuthShell>
  );
}
