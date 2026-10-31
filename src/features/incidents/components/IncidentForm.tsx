"use client";

import { useActionState, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createIncident, updateIncident } from "@/features/incidents/actions";
import type { Incident } from "@/features/incidents/queries";
import { INCIDENT_SEVERITIES, INCIDENT_TYPES } from "@/features/incidents/schemas";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";

type StudentOption = { id: string; firstName: string; lastName: string; admissionNumber: string };

const TYPE_LABEL: Record<(typeof INCIDENT_TYPES)[number], string> = {
  behavioural: "Behavioural",
  academic: "Academic",
  health: "Health",
  positive: "Positive observation",
  other: "Other",
};

const noopSubscribe = () => () => {};

/** "YYYY-MM-DDTHH:mm" in the browser's local time, for <input type="datetime-local">. */
function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function IncidentForm({ students, incident }: { students?: StudentOption[]; incident?: Incident }) {
  const router = useRouter();
  const action = incident ? updateIncident.bind(null, incident.id) : createIncident;
  const [state, formAction, pending] = useActionState(action, null);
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

  useEffect(() => {
    if (state?.ok && !incident) router.push(`/teacher/incidents/${state.data.id}`);
  }, [state, incident, router]);

  const fe = state && !state.ok ? state.fieldErrors : undefined;
  // Errors for fields shown inline stay there; anything else goes in the form-level alert.
  const inline = ["studentId", "occurredAt", "title", "description"];
  const stray = fe && Object.entries(fe).find(([k]) => !inline.includes(k))?.[1]?.[0];
  const formError = state && !state.ok ? (stray ?? (fe ? undefined : state.error)) : undefined;
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Step n={1} title="Learner and type">
        {students && (
          <Field label="Learner" error={fe?.studentId?.[0]}>
            <Select name="studentId" required defaultValue="">
              <option value="" disabled>Choose a learner</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>{s.lastName}, {s.firstName} ({s.admissionNumber})</option>
              ))}
            </Select>
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Type">
            <Select name="type" defaultValue={incident?.type ?? "behavioural"}>
              {INCIDENT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
            </Select>
          </Field>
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
      {state?.ok && incident && (
        <p role="status" className="rounded-field bg-success-soft px-4 py-3 text-sm font-medium text-success">Saved.</p>
      )}
      <Button type="submit" size="lg" loading={pending} className="self-start">
        {incident ? "Save changes" : "Save draft"}
      </Button>
    </form>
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
