"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { AudienceFields } from "@/features/announcements/components/AudienceFields";
import type { AudienceOptions } from "@/features/announcements/queries";
import type { Audience } from "@/features/announcements/schemas";
import { addSlip } from "@/features/permission-slips/actions";
import { SLIP_DETAILS_MAX, SLIP_TITLE_MAX } from "@/features/permission-slips/schemas";

/** `target`: the class a teacher asks, or what an admin may choose from. */
export function SlipForm({ today, target }: { today: string; target: { classId: string } | { options: AudienceOptions } }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(addSlip, null);
  const [audience, setAudience] = useState<Audience>("school");
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  // Start the next slip from "Whole school" (adjusting state while rendering, as React recommends).
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state?.ok) setAudience("school");
  }

  useEffect(() => {
    if (!state?.ok) return;
    toast({ title: "Sent. Parents can answer now." });
    formRef.current?.reset();
  }, [state]);

  return (
    <Card title="Ask for permission">
      <form
        ref={formRef}
        noValidate
        data-testid="slip-form"
        // onSubmit (instead of <form action>) stops React clearing the fields when the server returns an error.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        {/* Locked while saving: the form is cleared afterwards, so nothing typed meanwhile is lost. */}
        <fieldset disabled={pending} className="flex min-w-0 flex-col gap-4">
          <Field label="What is it for?" hint="For example: Outing to the zoo." error={errors?.title}>
            <Input name="title" required maxLength={SLIP_TITLE_MAX} />
          </Field>
          <Field label="What parents need to know" hint="Where, times, transport, cost and what to bring. You can't change this after sending." error={errors?.details}>
            <Textarea name="details" required maxLength={SLIP_DETAILS_MAX} rows={5} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Date" error={errors?.onDate}>
              <Input name="onDate" type="date" required min={today} />
            </Field>
            <Field label="Answer by" hint="Parents can't answer after this day." error={errors?.answerBy}>
              <Input name="answerBy" type="date" required min={today} />
            </Field>
          </div>
          {"classId" in target ? (
            <>
              <input type="hidden" name="audience" value="class" />
              <input type="hidden" name="classId" value={target.classId} />
            </>
          ) : (
            <AudienceFields options={target.options} audience={audience} onAudienceChange={setAudience} fieldError={(name) => errors?.[name]?.[0]} />
          )}
          <FormError message={state && !state.ok && !errors ? state.error : undefined} />
          <Button type="submit" loading={pending} className="self-start">Send to parents</Button>
        </fieldset>
      </form>
    </Card>
  );
}
