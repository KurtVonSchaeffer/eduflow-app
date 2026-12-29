"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { formatGrade } from "@/features/classes/grade";
import { addFeeItems } from "@/features/fees/structure-actions";
import { ITEM_DESCRIPTION_MAX } from "@/features/fees/structure-schemas";

/** Adds a fee to the year, with an amount for each grade or one for the whole school. */
export function FeeItemForm({ structureId, grades, payments }: { structureId: string; grades: number[]; payments: number }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(addFeeItems.bind(null, structureId), null);
  const firstWho = grades.length > 0 ? "grades" : "school";
  const [who, setWho] = useState(firstWho);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (!state?.ok) return;
    toast({ title: "Fee added." });
    formRef.current?.reset();
  }, [state]);

  return (
    <form
      ref={formRef}
      noValidate
      data-testid="fee-item-form"
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
      onReset={() => setWho(firstWho)}
    >
      <Field label="What is it for?" hint="Parents see this, for example: School fees." error={errors?.description}>
        <Input name="description" required maxLength={ITEM_DESCRIPTION_MAX} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Who pays this?" error={errors?.who}>
          <Select name="who" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="grades" disabled={grades.length === 0}>An amount for each grade</option>
            <option value="school">The same for the whole school</option>
          </Select>
        </Field>
        <Field label="How is it paid?" error={errors?.paid}>
          <Select name="paid" defaultValue="parts">
            <option value="parts">{payments === 1 ? "On the due date" : `Split over the ${payments} due dates`}</option>
            {payments > 1 && <option value="once">All on the first due date</option>}
          </Select>
        </Field>
      </div>
      {who === "school" ? (
        <Field label="Amount for the year (R)" error={errors?.amount}>
          <Input name="amount" required inputMode="decimal" autoComplete="off" />
        </Field>
      ) : (
        <fieldset className="flex flex-col gap-3">
          <legend className="text-sm font-semibold text-ink">Amount for the year (R)</legend>
          <p className="text-xs text-ink-muted">Leave a grade blank if it doesn&apos;t pay this.</p>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {grades.map((g) => (
              <Field key={g} label={formatGrade(g) ?? ""} error={errors?.[`grade-${g}`]}>
                <Input name={`grade-${g}`} inputMode="decimal" autoComplete="off" />
              </Field>
            ))}
          </div>
        </fieldset>
      )}
      <FormError message={state && !state.ok && !errors ? state.error : undefined} />
      <Button type="submit" variant="soft" loading={pending} className="self-start">Add fee</Button>
    </form>
  );
}
