"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { GRADE_OPTIONS } from "@/features/classes/grade";
import { updatePhases } from "@/features/grade-views/actions";
import { GUIDANCE_MAX, PHASE_NAME_MAX, type Phase } from "@/features/grade-views/logic";

/** Edit the school's phases: names, grade ranges and parent wording guidance. */
export function PhasesForm({ phases }: { phases: Phase[] }) {
  const [state, formAction, pending] = useActionState(updatePhases, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;
  const formError = state && !state.ok && !fe ? state.error : undefined;

  // onSubmit (not <form action>) so React does not reset the fields when the server returns an error.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card sm:p-6" data-testid="phases-settings" noValidate>
      <div>
        <h2 className="font-headline text-lg font-bold text-ink">Phases</h2>
        <p className="text-sm text-ink-muted">
          A learner&apos;s phase comes from their class&apos;s grade. It decides which observation types teachers see and the wording guidance you see when approving an update.
        </p>
      </div>
      <input type="hidden" name="count" value={phases.length} />
      {phases.map((p, i) => (
        <fieldset key={p.id} className="flex flex-col gap-3 rounded-field bg-surface-muted/60 p-4">
          <legend className="sr-only">{p.name}</legend>
          <input type="hidden" name={`phases.${i}.id`} value={p.id} />
          <Field label="Name" error={fe?.[`phases.${i}.name`]}>
            <Input name={`phases.${i}.name`} defaultValue={p.name} maxLength={PHASE_NAME_MAX} required className="bg-surface" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="From" error={fe?.[`phases.${i}.minGrade`]}>
              <Select name={`phases.${i}.minGrade`} defaultValue={p.minGrade} className="bg-surface">
                {GRADE_OPTIONS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
              </Select>
            </Field>
            <Field label="To" error={fe?.[`phases.${i}.maxGrade`]}>
              <Select name={`phases.${i}.maxGrade`} defaultValue={p.maxGrade} className="bg-surface">
                {GRADE_OPTIONS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Wording guidance for parent summaries" hint="Shown above the parent summary box when you approve an update for a learner in this phase." error={fe?.[`phases.${i}.guidance`]}>
            <Textarea name={`phases.${i}.guidance`} defaultValue={p.guidance} rows={2} maxLength={GUIDANCE_MAX} className="min-h-20 bg-surface" />
          </Field>
        </fieldset>
      ))}
      <FormError message={formError ?? (fe ? "Please check the highlighted fields." : undefined)} />
      {state?.ok && (
        <p role="status" className="rounded-field bg-success-soft px-4 py-3 text-sm font-medium text-success">Saved. Phases are updated.</p>
      )}
      <Button type="submit" loading={pending} className="self-start">Save phases</Button>
    </form>
  );
}
