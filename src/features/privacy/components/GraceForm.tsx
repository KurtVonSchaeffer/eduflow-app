"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import type { ActionResult } from "@/lib/action-result";

export function GraceForm({
  endsOn,
  action,
}: {
  endsOn: string;
  action: (prev: ActionResult<{ endsOn: string }> | null, form: FormData) => Promise<ActionResult<{ endsOn: string }>>;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="rounded-card bg-surface p-5 shadow-card">
      <h2 className="font-headline text-lg font-extrabold text-ink">Consent grace period</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Until this date, learners without consent are not blocked. The default grace is 30 days. After it, extra learner information stays blocked until a parent consents. Attendance is never blocked.
      </p>
      <div className="mt-4 max-w-xs">
        <Field label="Grace ends on">
          <Input name="endsOn" type="date" required defaultValue={endsOn} />
        </Field>
      </div>
      <Button type="submit" className="mt-4" loading={pending}>Save grace end date</Button>
      {state && !state.ok && <p role="alert" className="mt-2 text-sm font-medium text-danger">{state.error}</p>}
      {state?.ok && <p role="status" className="mt-2 text-sm text-ink">Saved.</p>}
    </form>
  );
}
