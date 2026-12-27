"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { AudienceFields } from "@/features/announcements/components/AudienceFields";
import type { AudienceOptions } from "@/features/announcements/queries";
import type { Audience } from "@/features/announcements/schemas";
import { addEvent } from "@/features/calendar/actions";
import { EVENT_DETAILS_MAX, EVENT_TITLE_MAX } from "@/features/calendar/schemas";

export function EventForm({ options }: { options: AudienceOptions }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(addEvent, null);
  const [audience, setAudience] = useState<Audience>("school");
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  // Start the next event from "Whole school" (adjusting state while rendering, as React recommends).
  const [handled, setHandled] = useState(state);
  if (state !== handled) {
    setHandled(state);
    if (state?.ok) setAudience("school");
  }

  useEffect(() => {
    if (!state?.ok) return;
    toast({ title: "Added to the calendar." });
    formRef.current?.reset();
  }, [state]);

  return (
    <Card title="Add to the calendar">
      <form
        ref={formRef}
        noValidate
        data-testid="event-form"
        className="flex flex-col gap-4"
        // onSubmit (instead of <form action>) stops React clearing the fields when the server returns an error.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        <Field label="What is it?" hint="For example: Sports day, or Term 2 starts." error={errors?.title}>
          <Input name="title" required maxLength={EVENT_TITLE_MAX} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Date" error={errors?.startsOn}>
            <Input name="startsOn" type="date" required />
          </Field>
          <Field label="Last day (optional)" error={errors?.endsOn}>
            <Input name="endsOn" type="date" />
          </Field>
          <Field label="Starts at (optional)" error={errors?.startTime}>
            <Input name="startTime" type="time" />
          </Field>
        </div>
        <Field label="Details (optional)" error={errors?.details}>
          <Textarea name="details" maxLength={EVENT_DETAILS_MAX} rows={3} />
        </Field>
        <AudienceFields options={options} audience={audience} onAudienceChange={setAudience} fieldError={(name) => errors?.[name]?.[0]} />
        <FormError message={state && !state.ok && !errors ? state.error : undefined} />
        <Button type="submit" loading={pending} className="self-start">Add event</Button>
      </form>
    </Card>
  );
}
