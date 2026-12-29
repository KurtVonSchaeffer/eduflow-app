"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import type { AudienceOptions } from "@/features/announcements/queries";
import type { Audience } from "@/features/announcements/schemas";
import { formatGrade } from "@/features/classes/grade";
import { chargeFees } from "@/features/fees/actions";
import { FEE_DESCRIPTION_MAX } from "@/features/fees/schemas";
import { plural } from "@/lib/format";

export function ChargeFeesForm({ options, today }: { options: AudienceOptions; today: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(chargeFees, null);
  const [audience, setAudience] = useState<Audience>("school");
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (!state?.ok) return;
    toast({ title: `Charged to ${plural(state.data.learners, "learner")}.` });
    formRef.current?.reset();
  }, [state]);

  return (
    <Card title="Charge a fee">
      <form
        ref={formRef}
        noValidate
        data-testid="charge-fees-form"
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
        onReset={() => setAudience("school")}
      >
        <Field label="What is it for?" hint="Parents see this, for example: Term 1 fees." error={errors?.description}>
          <Input name="description" required maxLength={FEE_DESCRIPTION_MAX} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Amount for each learner (R)" error={errors?.amount}>
            <Input name="amount" required inputMode="decimal" autoComplete="off" />
          </Field>
          <Field label="Date" error={errors?.date}>
            <Input name="date" type="date" required defaultValue={today} />
          </Field>
          <Field label="Due date" hint="Parents see a notice from 14 days before." error={errors?.dueDate}>
            <Input name="dueDate" type="date" required />
          </Field>
          <Field label="Who to charge" error={errors?.audience}>
            <Select name="audience" value={audience} onChange={(e) => setAudience(e.target.value as Audience)}>
              <option value="school">Whole school</option>
              <option value="grade" disabled={options.grades.length === 0}>One grade</option>
              <option value="class" disabled={options.classes.length === 0}>One class</option>
            </Select>
          </Field>
          {audience === "grade" && (
            <Field label="Grade" error={errors?.grade}>
              <Select name="grade" required defaultValue="">
                <option value="" disabled>Choose a grade</option>
                {options.grades.map((g) => <option key={g} value={g}>{formatGrade(g)}</option>)}
              </Select>
            </Field>
          )}
          {audience === "class" && (
            <Field label="Class" error={errors?.classId}>
              <Select name="classId" required defaultValue="">
                <option value="" disabled>Choose a class</option>
                {options.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
          )}
        </div>
        <p className="text-xs text-ink-muted">Parents see the charge straight away. To charge one learner, open that learner&apos;s page.</p>
        <FormError message={state && !state.ok && !errors ? state.error : undefined} />
        <Button type="submit" loading={pending} className="self-start">Charge fee</Button>
      </form>
    </Card>
  );
}
