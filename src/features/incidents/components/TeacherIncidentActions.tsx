"use client";

import { useState, useTransition } from "react";
import { reopenIncident, submitIncident } from "@/features/incidents/actions";
import type { IncidentStatus } from "@/features/incidents/queries";
import { primaryButtonClass } from "@/components/ui/form-styles";

export function TeacherIncidentActions({ id, status }: { id: string; status: IncidentStatus }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (status !== "draft" && status !== "rejected") return null;
  const submit = status === "draft";
  return (
    <div className="space-y-2">
      <button
        type="button"
        disabled={pending}
        className={primaryButtonClass}
        onClick={() =>
          start(async () => {
            const r = await (submit ? submitIncident(id) : reopenIncident(id));
            setError(r.ok ? null : r.error);
          })
        }
      >
        {submit ? "Submit for review" : "Reopen to edit"}
      </button>
      {error && <p role="alert" className="text-sm font-semibold text-[#93000a]">{error}</p>}
    </div>
  );
}
