"use client";

import { startTransition, useActionState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, FormError, Input } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveMarks } from "@/features/marks/actions";

export type MarkSheetLearner = { id: string; name: string; mark: number | null };

export function MarkSheet({ assessmentId, outOf, shared, learners, readOnly }: { assessmentId: string; outOf: number; shared: boolean; learners: MarkSheetLearner[]; readOnly: boolean }) {
  const [state, formAction, pending] = useActionState(saveMarks.bind(null, assessmentId), null);
  useEffect(() => {
    if (state?.ok) toast({ title: "Marks saved." });
  }, [state]);

  return (
    <Card>
      <form
        noValidate
        data-testid="mark-sheet"
        // onSubmit (instead of <form action>) stops React clearing the fields after saving.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-4">
          <legend className="mb-4 text-sm text-ink-muted">Leave a mark empty for a learner who missed it. It won&apos;t count against them.</legend>
          <ul className="flex flex-col divide-y divide-line">
            {learners.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2">
                <label htmlFor={`mark-${l.id}`} className="min-w-0 flex-1 truncate font-medium text-ink" title={l.name}>{l.name}</label>
                <Input id={`mark-${l.id}`} name={`mark-${l.id}`} inputMode="decimal" autoComplete="off" defaultValue={l.mark ?? ""} maxLength={6} className="w-20 text-right" />
                <span className="w-14 shrink-0 text-sm text-ink-muted">/ {outOf}</span>
              </li>
            ))}
          </ul>
          <Checkbox name="shared" defaultChecked={shared} label={<span className="font-semibold">Parents can see their own child&apos;s mark</span>} />
          <FormError message={state && !state.ok ? state.error : undefined} />
          {!readOnly && <Button type="submit" loading={pending} className="self-start">Save marks</Button>}
        </fieldset>
      </form>
    </Card>
  );
}
