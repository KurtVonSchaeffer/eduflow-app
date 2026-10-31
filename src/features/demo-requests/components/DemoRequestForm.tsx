"use client";

import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { submitDemoRequest } from "@/features/demo-requests/actions";
import { HONEYPOT_FIELD, LEARNER_BAND_LABEL, LEARNER_BANDS } from "@/features/demo-requests/schemas";

export function DemoRequestForm() {
  const [state, formAction, pending] = useActionState(submitDemoRequest, null);

  if (state?.ok) {
    return (
      <Card className="flex flex-col items-center gap-3 py-12 text-center">
        <div role="status" className="flex flex-col items-center gap-3">
          <CheckCircle2 aria-hidden className="size-12 text-success" />
          <p className="font-headline text-lg font-bold text-ink">Thanks — we&apos;ll be in touch within two working days.</p>
        </div>
      </Card>
    );
  }

  const fieldError = (name: string) => (state && !state.ok ? state.fieldErrors?.[name]?.[0] : undefined);
  const formError = state && !state.ok ? (state.fieldErrors ? "Please fix the highlighted fields." : state.error) : undefined;
  const consentError = fieldError("consent");

  // Submitting through onSubmit (instead of <form action>) stops React resetting the fields when the
  // server returns an error, so visitors never have to retype everything.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="fullName" label="Your name" error={fieldError("fullName")}>
            <Input name="fullName" autoComplete="name" required />
          </Field>
          <Field id="role" label="Your role" error={fieldError("role")}>
            <Input name="role" required placeholder="Principal, Deputy, Bursar…" />
          </Field>
        </div>
        <Field id="schoolName" label="School" error={fieldError("schoolName")}>
          <Input name="schoolName" autoComplete="organization" required />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="email" label="Work email" error={fieldError("email")}>
            <Input name="email" type="email" autoComplete="email" required />
          </Field>
          <Field id="phone" label="Phone (optional)" error={fieldError("phone")}>
            <Input name="phone" type="tel" autoComplete="tel" />
          </Field>
        </div>
        <Field id="learnerBand" label="Number of learners" error={fieldError("learnerBand")}>
          <Select name="learnerBand" required defaultValue="">
            <option value="" disabled>Choose…</option>
            {LEARNER_BANDS.map((b) => (
              <option key={b} value={b}>{LEARNER_BAND_LABEL[b]}</option>
            ))}
          </Select>
        </Field>
        <Field id="message" label="Anything we should know? (optional)" error={fieldError("message")}>
          <Textarea name="message" rows={4} />
        </Field>

        {/* Honeypot: hidden from people and assistive tech; bots fill it in. */}
        <div aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">
          <label htmlFor={HONEYPOT_FIELD}>Leave this empty</label>
          <input id={HONEYPOT_FIELD} name={HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" />
        </div>

        <div>
          <Checkbox
            name="consent"
            aria-invalid={consentError ? true : undefined}
            aria-describedby={consentError ? "consent-error" : undefined}
            label={
              <>
                I agree that EduFlow may use these details to contact me about a demo, as described in the{" "}
                <Link href="/privacy" className="font-semibold text-ink underline underline-offset-2">privacy policy</Link>.
              </>
            }
          />
          {consentError && <p id="consent-error" className="text-xs font-medium text-danger">{consentError}</p>}
        </div>

        <FormError message={formError} />
        <Button type="submit" size="lg" fullWidth loading={pending} disabled={pending}>
          {pending ? "Sending…" : "Request a demo"}
        </Button>
      </form>
    </Card>
  );
}
