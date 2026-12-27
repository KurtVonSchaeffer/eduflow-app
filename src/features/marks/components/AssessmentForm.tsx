"use client";

import { startTransition, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Input } from "@/components/ui/field";
import { addAssessment } from "@/features/marks/actions";
import { ASSESSMENT_TITLE_MAX, OUT_OF_MAX, SUBJECT_MAX, type Term } from "@/features/marks/logic";

/** Adds a test or task. `subjects`: ones already used, so the same subject is spelled the same way. */
export function AssessmentForm({ classId, term, today, subjects }: { classId: string; term: Term; today: string; subjects: string[] }) {
  const [state, formAction, pending] = useActionState(addAssessment.bind(null, classId), null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <Card title={`Add marks for term ${term}`}>
      <form
        noValidate
        data-testid="assessment-form"
        className="flex flex-col gap-4"
        // onSubmit (instead of <form action>) stops React clearing the fields when the server returns an error.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        <input type="hidden" name="term" value={term} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Subject" hint="Marks with the same subject are added together on the report." error={errors?.subject}>
            <Input name="subject" required maxLength={SUBJECT_MAX} list="subjects" autoComplete="off" />
          </Field>
          <Field label="What was assessed?" hint="For example: Test 1, or Poetry project." error={errors?.title}>
            <Input name="title" required maxLength={ASSESSMENT_TITLE_MAX} />
          </Field>
          <Field label="Marks out of" error={errors?.outOf}>
            <Input name="outOf" type="number" inputMode="numeric" required min={1} max={OUT_OF_MAX} />
          </Field>
          <Field label="Date" error={errors?.date}>
            <Input name="date" type="date" required defaultValue={today} />
          </Field>
        </div>
        <datalist id="subjects">
          {subjects.map((s) => <option key={s} value={s} />)}
        </datalist>
        <FormError message={state && !state.ok && !errors ? state.error : undefined} />
        <Button type="submit" loading={pending} className="self-start">Next: enter marks</Button>
      </form>
    </Card>
  );
}
