"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/legacy-button";
import { Input } from "@/components/ui/legacy-input";
import { setPassword } from "@/features/auth/actions";

export function PasswordForm({ title, blurb }: { title: string; blurb: string }) {
  const [state, action, pending] = useActionState(setPassword, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <main className="min-h-screen flex items-center justify-center p-8 bg-surface">
      <div className="w-full max-w-md space-y-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-extrabold tracking-tighter text-on-surface font-headline">{title}</h1>
          <p className="text-on-surface-variant font-medium text-sm">{blurb}</p>
        </div>
        <form action={action} className="space-y-6">
          <Input
            label="New password"
            name="password"
            type="password"
            required
            minLength={10}
            autoComplete="new-password"
            error={fe?.password?.[0]}
          />
          <Input
            label="Confirm password"
            name="confirm"
            type="password"
            required
            autoComplete="new-password"
            error={fe?.confirm?.[0]}
          />
          {state && !state.ok && !fe && (
            <div role="alert" className="p-3 bg-error-container text-on-error-container rounded-lg text-xs font-bold">
              {state.error}
            </div>
          )}
          <Button type="submit" fullWidth loading={pending}>
            Set password
          </Button>
        </form>
      </div>
    </main>
  );
}
