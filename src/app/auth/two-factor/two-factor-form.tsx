"use client";

import { useActionState } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/field";
import { signOut } from "@/features/auth/actions";
import { confirmTwoFactor, startTwoFactorSetup } from "@/features/auth/two-factor-actions";

export function TwoFactorForm({ enrolled, next }: { enrolled: boolean; next?: string }) {
  const [setup, startSetup, starting] = useActionState(startTwoFactorSetup, null);
  const [state, confirm, confirming] = useActionState(confirmTwoFactor, null);
  const key = setup?.ok ? setup.data : null;

  return (
    <AuthShell
      title={enrolled ? "Enter your code" : "Protect your account"}
      subtitle={
        enrolled
          ? "Open your authenticator app and enter the 6-digit code for EduFlow."
          : "Administrators sign in with a password and a code from their phone, so a stolen password is not enough."
      }
      tone="lavender"
      illustration="shield"
    >
      <div className="flex flex-col gap-4">
        {!enrolled && !key && (
          <form action={startSetup} className="flex flex-col gap-4">
            <p className="text-sm text-ink-muted">
              You need an authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator.
            </p>
            <FormError message={setup && !setup.ok ? setup.error : undefined} />
            <Button type="submit" fullWidth size="lg" loading={starting}>
              Set up two-factor sign-in
            </Button>
          </form>
        )}
        {key && (
          <div className="flex flex-col gap-3 text-sm text-ink-muted">
            <p>Scan this with your authenticator app:</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={key.qrCode} alt="QR code for your authenticator app" width={176} height={176} className="self-center rounded-field bg-white p-2" />
            <p>
              Can&apos;t scan it? Enter this key instead:{" "}
              <code data-testid="two-factor-key" className="font-semibold break-all text-ink select-all">
                {key.secret}
              </code>
            </p>
          </div>
        )}
        {(enrolled || key) && (
          <form action={confirm} className="flex flex-col gap-4">
            {next && <input type="hidden" name="next" value={next} />}
            <Field label="6-digit code">
              <Input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus />
            </Field>
            <FormError message={state && !state.ok ? (state.fieldErrors?.code?.[0] ?? state.error) : undefined} />
            <Button type="submit" fullWidth size="lg" loading={confirming}>
              Continue
            </Button>
          </form>
        )}
        {enrolled && (
          <p className="text-sm text-ink-muted">
            Lost your phone? Ask another administrator at your school to reset your two-factor sign-in, or contact EduFlow.
          </p>
        )}
        <form action={signOut}>
          <Button type="submit" variant="ghost" fullWidth>
            Sign out
          </Button>
        </form>
      </div>
    </AuthShell>
  );
}
