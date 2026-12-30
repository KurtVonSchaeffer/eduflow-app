"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveContact, saveMedical } from "@/features/learner-care/actions";
import type { Contact, Medical } from "@/features/learner-care/queries";
import {
  CONTACT_NOTES_MAX,
  DOCTOR_NAME_MAX,
  EMAIL_MAX,
  HEALTH_TEXT_MAX,
  MAX_CONTACTS,
  MEDICAL_NOTES_MAX,
  NAME_MAX,
  PHONE_MAX,
  RELATIONSHIP_MAX,
} from "@/features/learner-care/schemas";
import type { ActionResult } from "@/lib/action-result";
import { useT } from "@/lib/i18n/client";

const ORDINALS = ["1st", "2nd", "3rd", "4th", "5th", "6th"] as const;

function useFormFeedback(state: ActionResult<null> | null, success: string, onDone: () => void) {
  const t = useT();
  const handled = useRef<ActionResult<null> | null>(null);
  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    toast({ title: success });
    onDone();
  }, [state, success, onDone]);
  const translated = (message?: string) => message && t.message(message);
  const fieldError = (name: string) => (state && !state.ok ? translated(state.fieldErrors?.[name]?.[0]) : undefined);
  const formError = state && !state.ok ? translated(state.fieldErrors ? "Please check the highlighted fields." : state.error) : undefined;
  return { fieldError, formError };
}

// onSubmit (instead of <form action>) stops React clearing the fields when the server returns an error.
function submitWith(formAction: (data: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  };
}

export function ContactForm({
  studentId,
  contact,
  nextPriority,
  onDone,
}: {
  studentId: string;
  contact?: Contact;
  nextPriority: number;
  onDone: () => void;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(saveContact.bind(null, studentId, contact?.id ?? null), null);
  const { fieldError, formError } = useFormFeedback(state, contact ? t("Contact saved.") : t("Contact added."), onDone);
  return (
    <form onSubmit={submitWith(formAction)} className="flex flex-col gap-4" noValidate data-testid="contact-form">
      <Field label={t("Name")} error={fieldError("name")}>
        <Input name="name" required maxLength={NAME_MAX} autoComplete="off" defaultValue={contact?.name} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Relationship")} hint={t("For example Mother, Uncle or Neighbour.")} error={fieldError("relationship")}>
          <Input name="relationship" required maxLength={RELATIONSHIP_MAX} defaultValue={contact?.relationship} />
        </Field>
        <Field label={t("Call order")} error={fieldError("priority")}>
          <Select name="priority" defaultValue={contact?.priority ?? nextPriority}>
            {ORDINALS.slice(0, MAX_CONTACTS).map((label, i) => (
              <option key={label} value={i + 1}>
                {t(label)}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Phone")} error={fieldError("phone")}>
          <Input name="phone" type="tel" inputMode="tel" required maxLength={PHONE_MAX} autoComplete="off" defaultValue={contact?.phone} />
        </Field>
        <Field label={t("Other phone (optional)")} error={fieldError("altPhone")}>
          <Input name="altPhone" type="tel" inputMode="tel" maxLength={PHONE_MAX} autoComplete="off" defaultValue={contact?.altPhone ?? ""} />
        </Field>
      </div>
      <Field label={t("Email (optional)")} error={fieldError("email")}>
        <Input name="email" type="email" maxLength={EMAIL_MAX} autoComplete="off" defaultValue={contact?.email ?? ""} />
      </Field>
      <Field label={t("Notes (optional)")} hint={t("For example: works shifts, call after 14:00.")} error={fieldError("notes")}>
        <Textarea name="notes" maxLength={CONTACT_NOTES_MAX} rows={3} defaultValue={contact?.notes} />
      </Field>
      <Checkbox name="isEmergency" defaultChecked={contact?.isEmergency ?? false} label={<span className="font-semibold">{t("Emergency contact")}</span>} />
      <FormError message={formError} />
      <Button type="submit" loading={pending}>
        {contact ? t("Save contact") : t("Add contact")}
      </Button>
    </form>
  );
}

export function MedicalForm({ studentId, medical, onDone }: { studentId: string; medical: Medical | null; onDone: () => void }) {
  const t = useT();
  const [state, formAction, pending] = useActionState(saveMedical.bind(null, studentId), null);
  const { fieldError, formError } = useFormFeedback(state, t("Medical details saved."), onDone);
  return (
    <form onSubmit={submitWith(formAction)} className="flex flex-col gap-4" noValidate data-testid="medical-form">
      <Field label={t("Allergies")} hint={t("Leave blank if there are none.")} error={fieldError("allergies")}>
        <Textarea name="allergies" maxLength={HEALTH_TEXT_MAX} rows={3} defaultValue={medical?.allergies} />
      </Field>
      <Field label={t("Conditions")} hint={t("For example asthma or epilepsy.")} error={fieldError("conditions")}>
        <Textarea name="conditions" maxLength={HEALTH_TEXT_MAX} rows={3} defaultValue={medical?.conditions} />
      </Field>
      <Field label={t("Medication")} error={fieldError("medication")}>
        <Textarea name="medication" maxLength={HEALTH_TEXT_MAX} rows={3} defaultValue={medical?.medication} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("Doctor's name")} error={fieldError("doctor_name")}>
          <Input name="doctor_name" maxLength={DOCTOR_NAME_MAX} autoComplete="off" defaultValue={medical?.doctorName} />
        </Field>
        <Field label={t("Doctor's phone")} error={fieldError("doctor_phone")}>
          <Input name="doctor_phone" type="tel" inputMode="tel" maxLength={PHONE_MAX} autoComplete="off" defaultValue={medical?.doctorPhone} />
        </Field>
      </div>
      <Field label={t("Other notes")} error={fieldError("notes")}>
        <Textarea name="notes" maxLength={MEDICAL_NOTES_MAX} rows={3} defaultValue={medical?.notes} />
      </Field>
      <FormError message={formError} />
      <Button type="submit" loading={pending}>
        {t("Save medical details")}
      </Button>
    </form>
  );
}
