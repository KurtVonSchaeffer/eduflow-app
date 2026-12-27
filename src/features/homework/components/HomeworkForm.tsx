"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { setHomework } from "@/features/homework/actions";
import { HOMEWORK_DETAILS_MAX, HOMEWORK_TITLE_MAX } from "@/features/homework/schemas";

export function HomeworkForm({ classId, today }: { classId: string; today: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(setHomework.bind(null, classId), null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (!state?.ok) return;
    toast({ title: "Homework set. Parents can see it now." });
    formRef.current?.reset();
  }, [state]);

  return (
    <Card title="Set homework">
      <form
        ref={formRef}
        noValidate
        data-testid="homework-form"
        className="flex flex-col gap-4"
        // onSubmit (instead of <form action>) stops React clearing the fields when the server returns an error.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        <Field label="Homework" hint="For example: Maths, page 12, questions 1 to 5." error={errors?.title}>
          <Input name="title" required maxLength={HOMEWORK_TITLE_MAX} />
        </Field>
        <Field label="Details (optional)" error={errors?.details}>
          <Textarea name="details" maxLength={HOMEWORK_DETAILS_MAX} rows={3} />
        </Field>
        <Field label="Due" error={errors?.dueDate}>
          <Input name="dueDate" type="date" required min={today} />
        </Field>
        <FormError message={state && !state.ok && !errors ? state.error : undefined} />
        <Button type="submit" loading={pending} className="self-start">Set homework</Button>
      </form>
    </Card>
  );
}
