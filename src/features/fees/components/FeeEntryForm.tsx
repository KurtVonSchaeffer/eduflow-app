"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { addFeeEntry } from "@/features/fees/actions";
import { ENTRY_KINDS, FEE_DESCRIPTION_MAX } from "@/features/fees/schemas";

/** Records a payment, charge or discount on one learner's account. */
export function FeeEntryForm({ studentId, today }: { studentId: string; today: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(addFeeEntry.bind(null, studentId), null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (!state?.ok) return;
    toast({ title: "Added to the account." });
    formRef.current?.reset();
  }, [state]);

  return (
    <form
      ref={formRef}
      noValidate
      data-testid="fee-entry-form"
      className="flex flex-col gap-4 border-t border-line pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Add" error={errors?.kind}>
          <Select name="kind" defaultValue="payment">
            {Object.entries(ENTRY_KINDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </Field>
        <Field label="Amount (R)" error={errors?.amount}>
          <Input name="amount" required inputMode="decimal" autoComplete="off" />
        </Field>
        <Field label="Date" error={errors?.date}>
          <Input name="date" type="date" required defaultValue={today} />
        </Field>
        <Field label="Note (optional)" error={errors?.description}>
          <Input name="description" maxLength={FEE_DESCRIPTION_MAX} />
        </Field>
      </div>
      <FormError message={state && !state.ok && !errors ? state.error : undefined} />
      <Button type="submit" variant="soft" loading={pending} className="self-start">Add to account</Button>
    </form>
  );
}
