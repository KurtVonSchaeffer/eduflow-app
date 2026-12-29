"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Illustration } from "@/components/ui/illustration";
import { addChild } from "@/features/guardians/actions";
import { AcceptPrivacy } from "@/features/privacy/components/AcceptPrivacy";
import { cn } from "@/lib/cn";

export function AddChildForm() {
  const [state, formAction, pending] = useActionState(addChild, null);
  const message = state?.ok
    ? `${state.data.studentName} is now linked to your account.`
    : state
      ? (state.fieldErrors ? Object.values(state.fieldErrors)[0]?.[0] : undefined) ?? state.error
      : null;

  return (
    <form action={formAction} className="relative flex flex-col gap-4 overflow-hidden rounded-card bg-surface p-5 shadow-card sm:p-6">
      <Illustration name="star" size={96} className="absolute -top-2 -right-2 size-20 max-[359px]:hidden" />
      <h2 className="pr-16 font-headline text-lg font-bold text-ink">Add a child</h2>
      <Field label="Learner link code" hint="Your school office gives each family a one-time code.">
        <Input name="code" required autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false} enterKeyHint="done" placeholder="ABC-123-456" className="font-mono tracking-widest" />
      </Field>
      <AcceptPrivacy />
      {message && (
        <p role="status" className={cn("rounded-field px-4 py-3 text-sm font-medium", state?.ok ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
          {message}
        </p>
      )}
      <Button type="submit" size="lg" loading={pending}>
        Add child
      </Button>
    </form>
  );
}
