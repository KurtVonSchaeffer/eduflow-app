"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { addFundraiser } from "@/features/fundraisers/actions";
import { FUNDRAISER_NAME_MAX, HOW_TO_PAY_MAX } from "@/features/fundraisers/schemas";

export function FundraiserForm({ today }: { today: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(addFundraiser, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (!state?.ok) return;
    toast({ title: "Fundraiser added." });
    formRef.current?.reset();
  }, [state]);

  return (
    <Card title="Add a fundraiser">
      <form
        ref={formRef}
        noValidate
        data-testid="fundraiser-form"
        // onSubmit (instead of <form action>) stops React clearing the fields when the server returns an error.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        {/* Locked while saving: the form is cleared afterwards, so nothing typed meanwhile is lost. */}
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
          <Field label="What is it?" hint="For example: Fun run for new sports kit." error={errors?.name}>
            <Input name="name" required maxLength={FUNDRAISER_NAME_MAX} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Goal for the school (R)" error={errors?.goal}>
              <Input name="goal" required inputMode="decimal" autoComplete="off" />
            </Field>
            <Field label="Last day" error={errors?.lastDay}>
              <Input name="lastDay" type="date" required min={today} />
            </Field>
          </div>
          <Field label="How to pay" hint="For example: Send cash in a named envelope to the class teacher." error={errors?.howToPay}>
            <Textarea name="howToPay" required maxLength={HOW_TO_PAY_MAX} rows={3} />
          </Field>
          <p className="text-xs text-ink-muted">Teachers and parents see it straight away. It is never added to school fees.</p>
          <FormError message={state && !state.ok && !errors ? state.error : undefined} />
          <Button type="submit" loading={pending} className="self-start">Add fundraiser</Button>
        </fieldset>
      </form>
    </Card>
  );
}
