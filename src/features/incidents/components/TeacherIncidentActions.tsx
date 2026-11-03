"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { reopenIncident, submitIncident } from "@/features/incidents/actions";
import type { IncidentStatus } from "@/features/incidents/queries";

export function TeacherIncidentActions({ id, status }: { id: string; status: IncidentStatus }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (status !== "draft" && status !== "rejected") return null;
  const submit = status === "draft";
  return (
    <div className="flex flex-col gap-2">
      <Button
        size="lg"
        loading={pending}
        className="self-start"
        onClick={() =>
          start(async () => {
            const r = await (submit ? submitIncident(id) : reopenIncident(id));
            setError(r.ok ? null : r.error);
            if (!r.ok) return;
            // Reopen swaps the read-only view for the edit form. Under next start that client-side swap
            // sometimes never finished (the transition stayed pending), so reload: the change is saved.
            if (submit) router.refresh();
            else window.location.reload();
          })
        }
      >
        {submit ? "Submit for review" : "Reopen to edit"}
      </Button>
      <FormError message={error ?? undefined} />
    </div>
  );
}
