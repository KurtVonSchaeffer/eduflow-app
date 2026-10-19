"use client";

import { useActionState, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { createIncident, updateIncident } from "@/features/incidents/actions";
import type { Incident } from "@/features/incidents/queries";
import { INCIDENT_SEVERITIES, INCIDENT_TYPES } from "@/features/incidents/schemas";
import { cardClass, fieldClass, firstError, labelClass, primaryButtonClass } from "@/components/ui/form-styles";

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

  const error = firstError(state);
  return (
    <form action={formAction} className={`${cardClass} space-y-4`}>
      {students && (
        <div>
          <label htmlFor="studentId" className={labelClass}>Student</label>
          <select id="studentId" name="studentId" required defaultValue="" className={fieldClass}>
            <option value="" disabled>Choose a student</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>{s.lastName}, {s.firstName} ({s.admissionNumber})</option>
            ))}
          </select>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label htmlFor="type" className={labelClass}>Type</label>
          <select id="type" name="type" defaultValue={incident?.type ?? "behavioural"} className={fieldClass}>
            {INCIDENT_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="severity" className={labelClass}>Severity</label>
          <select id="severity" name="severity" defaultValue={incident?.severity ?? "low"} className={fieldClass}>
            {INCIDENT_SEVERITIES.map((s) => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="occurredLocal" className={labelClass}>When</label>
          <input id="occurredLocal" type="datetime-local" required value={local} onChange={(e) => setLocal(e.target.value)} className={fieldClass} />
          <input type="hidden" name="occurredAt" value={occurredAt} />
        </div>
      </div>
      <div>
        <label htmlFor="title" className={labelClass}>Title (parents see this if the incident is approved)</label>
        <input id="title" name="title" required defaultValue={incident?.title} className={fieldClass} />
      </div>
      <div>
        <label htmlFor="description" className={labelClass}>What happened (staff only)</label>
        <textarea id="description" name="description" required rows={6} defaultValue={incident?.description} className={fieldClass} />
        <p className="mt-1 text-xs text-on-surface-variant">Parents never see this text. An administrator writes the parent-facing summary when approving.</p>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-[#93000a]">{error}</p>}
      {state?.ok && incident && <p role="status" className="text-sm font-semibold text-primary">Saved.</p>}
      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Saving…" : incident ? "Save changes" : "Save draft"}
      </button>
    </form>
  );
}
