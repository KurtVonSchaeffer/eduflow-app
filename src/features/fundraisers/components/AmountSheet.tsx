"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FormError, Input } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveAmounts } from "@/features/fundraisers/actions";

export type AmountSheetLearner = { id: string; name: string; amountCents: number | null };

/** 5000 as "50" and 5050 as "50.50", ready to edit. */
const typed = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(cents % 100 === 0 ? 0 : 2));

export function AmountSheet({ fundraiserId, classId, learners, readOnly }: { fundraiserId: string; classId: string; learners: AmountSheetLearner[]; readOnly: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(saveAmounts.bind(null, fundraiserId, classId), null);
  useEffect(() => {
    if (!state?.ok) return;
    toast({ title: "Amounts saved." });
    formRef.current?.reset(); // every field back to what is saved now, so only later changes are sent
  }, [state]);

  return (
    <Card>
      <form
        ref={formRef}
        noValidate
        data-testid="amount-sheet"
        // onSubmit (instead of <form action>) stops React clearing the fields after saving.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          // Only what was changed: another teacher may have saved the other learners since this page loaded.
          for (const input of event.currentTarget.querySelectorAll("input")) {
            if (input.value === input.defaultValue) data.delete(input.name);
          }
          startTransition(() => formAction(data));
        }}
      >
        <fieldset disabled={readOnly || pending} className="flex min-w-0 flex-col gap-4">
          <legend className="mb-4 text-sm text-ink-muted">Enter the total each learner has brought so far. Leave it empty for nothing. Parents only see the school&apos;s total.</legend>
          <ul className="flex flex-col divide-y divide-line">
            {learners.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2">
                <label htmlFor={`amount-${l.id}`} className="min-w-0 flex-1 truncate font-medium text-ink" title={l.name}>{l.name}</label>
                <span aria-hidden className="text-sm text-ink-muted">R</span>
                <Input id={`amount-${l.id}`} name={`amount-${l.id}`} inputMode="decimal" autoComplete="off" defaultValue={typed(l.amountCents)} maxLength={12} className="w-28 text-right" />
              </li>
            ))}
          </ul>
          <FormError message={state && !state.ok ? state.error : undefined} />
          {!readOnly && <Button type="submit" loading={pending} className="self-start">Save amounts</Button>}
        </fieldset>
      </form>
    </Card>
  );
}
