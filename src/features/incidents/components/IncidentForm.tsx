"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createIncident, updateIncident } from "@/features/incidents/actions";
import { typeChoices, type ObservationType } from "@/features/grade-views/logic";
import type { Incident } from "@/features/incidents/queries";
import { INCIDENT_SEVERITIES } from "@/features/incidents/schemas";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

/** phaseId: the learner's phase (from their class's grade), or null. */
type StudentOption = { id: string; firstName: string; lastName: string; admissionNumber: string; phaseId?: string | null };

const noopSubscribe = () => () => {};

/** "YYYY-MM-DDTHH:mm" in the browser's local time, for <input type="datetime-local">. */
function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function IncidentForm({
  students,
  incident,
  observationTypes = [],
  phaseId: incidentPhaseId = null,
}: {
  students?: StudentOption[];
  incident?: Incident;
  /** The school's observation types (active or not); the form offers those for the learner's phase. */
  observationTypes?: ObservationType[];
  /** Edit mode: the incident's learner's phase. */
  phaseId?: string | null;
}) {
  const router = useRouter();
  const [studentId, setStudentId] = useState("");
  const learnerChosen = !students || studentId !== "";
  const phaseId = students ? (students.find((s) => s.id === studentId)?.phaseId ?? null) : incidentPhaseId;
  // Feedback and the redirect run here, when the server replies, not in an effect: the page refreshes
  // after saving and that can remount this form, so `state` may never reach the old instance.
  const [state, formAction, pending] = useActionState(
    async (prev: Awaited<ReturnType<typeof createIncident>> | null, form: FormData) => {
      const result = incident ? await updateIncident(incident.id, prev, form) : await createIncident(prev, form);
      if (result.ok) {
        if (incident) toast({ title: "Saved." });
        else router.push(`/teacher/incidents/${result.data.id}`);
      }
      return result;
    },
    null,
  );
  // The browser converts its local time to an exact instant so the server never guesses a timezone.
  // The default time comes from the browser's clock and zone; the server renders in UTC and leaves it blank.
  const initialOccurredAt = incident?.occurred_at;
  const clientDefault = useSyncExternalStore(
    noopSubscribe,
    () => toLocalInput(initialOccurredAt ? new Date(initialOccurredAt) : new Date()),
    () => "",
  );
  const [edited, setLocal] = useState<string | null>(null);
  const local = edited ?? clientDefault;
  const occurredAt = local ? new Date(local).toISOString() : "";

  const fe = state && !state.ok ? state.fieldErrors : undefined;
  // Errors for fields shown inline stay there; anything else goes in the form-level alert.
  const inline = ["studentId", "occurredAt", "title", "description", "observationTypeId"];
  const stray = fe && Object.entries(fe).find(([k]) => !inline.includes(k))?.[1]?.[0];
  const formError = state && !state.ok ? (stray ?? (fe ? undefined : state.error)) : undefined;
  return (
    // React resets a submitted form to its defaults; keying on the saved row makes those the new values.
    <form key={incident ? JSON.stringify(incident) : undefined} action={formAction} className="flex flex-col gap-4">
      <Step n={1} title="Learner and type">
        {students && (
          <Field label="Learner" error={fe?.studentId?.[0]}>
            <Select name="studentId" required value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="" disabled>Choose a learner</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.lastName}, {s.firstName} ({s.admissionNumber})</option>
              ))}
            </Select>
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <TypePicker
            // A different learner can mean a different phase: start the choice again.
            key={learnerChosen ? (phaseId ?? "none") : "no-learner"}
            // Until a learner is chosen there is no phase, so offer the five categories.
            types={learnerChosen ? observationTypes : []}
            phaseId={phaseId}
            incident={incident}
            error={fe?.observationTypeId?.[0]}
          />
          <Field label="Severity">
            <Select name="severity" defaultValue={incident?.severity ?? "low"}>
              {INCIDENT_SEVERITIES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
            </Select>
          </Field>
        </div>
        <Field label="When" error={fe?.occurredAt?.[0]}>
          <Input id="occurredLocal" type="datetime-local" required value={local} onChange={(e) => setLocal(e.target.value)} />
        </Field>
        <input type="hidden" name="occurredAt" value={occurredAt} />
      </Step>

      <Step n={2} title="Details">
        <Field label="Title" hint="Parents see this if an administrator approves the entry." error={fe?.title?.[0]}>
          <Input name="title" required defaultValue={incident?.title} />
        </Field>
        <Field
          label="What happened (staff only)"
          hint="Parents never see this text. An administrator writes the parent-facing summary when approving."
          error={fe?.description?.[0]}
        >
          <Textarea name="description" required rows={6} defaultValue={incident?.description} />
        </Field>
      </Step>

      <FormError message={formError} />
      <Button type="submit" size="lg" loading={pending} className="self-start">
        {incident ? "Save changes" : "Save draft"}
      </Button>
    </form>
  );
}

/**
 * The phase's observation types (each carries its category), or the five categories when the
 * school has none for that phase. Always submits `type`; submits `observationTypeId` for a type.
 */
function TypePicker({
  types,
  phaseId,
  incident,
  error,
}: {
  types: ObservationType[];
  phaseId: string | null;
  incident?: Incident;
  error?: string;
}) {
  const choices = typeChoices(types, phaseId, incident?.observation_type_id);
  const usesTypes = choices[0]?.observationTypeId != null;
  // Editing: keep the entry's type, or (for entries saved without one) the first type in its category.
  const current = incident
    ? (choices.find((c) => usesTypes && c.observationTypeId === incident.observation_type_id) ??
      choices.find((c) => c.category === incident.type))
    : undefined;
  const [value, setValue] = useState(current?.value ?? (usesTypes ? (choices[0]?.value ?? "") : "behavioural"));
  const chosen = choices.find((c) => c.value === value) ?? choices[0];

  if (!usesTypes) {
    return (
      <Field label="Type">
        <Select name="type" value={value} onChange={(e) => setValue(e.target.value)}>
          {choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
      </Field>
    );
  }
  return (
    <>
      <Field label="Type" error={error}>
        <Select name="observationTypeId" value={value} onChange={(e) => setValue(e.target.value)}>
          {choices.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </Select>
      </Field>
      <input type="hidden" name="type" value={chosen?.category ?? ""} />
    </>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card sm:p-6">
      <h2 className="flex items-center gap-3 font-headline text-lg font-bold text-ink">
        <span aria-hidden className="inline-flex size-8 items-center justify-center rounded-full bg-ink text-sm text-white">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}
