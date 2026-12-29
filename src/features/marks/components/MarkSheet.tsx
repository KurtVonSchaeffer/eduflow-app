"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, FormError, Input } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveMarks } from "@/features/marks/actions";
import type { PasteLearner } from "@/features/marks/paste";
import { plural } from "@/lib/format";
import { PasteMarks } from "./PasteMarks";

export type MarkSheetLearner = PasteLearner & { mark: number | null };

export function MarkSheet({ assessmentId, title, outOf, shared, learners, readOnly }: { assessmentId: string; title: string; outOf: number; shared: boolean; learners: MarkSheetLearner[]; readOnly: boolean }) {
  const [state, formAction, pending] = useActionState(saveMarks.bind(null, assessmentId), null);
  const form = useRef<HTMLFormElement>(null);
  const [pasted, setPasted] = useState<{ count: number; problems: string[] } | null>(null);
  useEffect(() => {
    if (state?.ok) toast({ title: "Marks saved." });
  }, [state]);

  function fillIn({ marks, problems }: { marks: { id: string; mark: string }[]; problems: string[] }) {
    for (const { id, mark } of marks) {
      const input = form.current?.elements.namedItem(`mark-${id}`);
      if (input instanceof HTMLInputElement) input.value = mark;
    }
    setPasted({ count: marks.length, problems });
  }

  return (
    <Card>
      {!readOnly && learners.length > 0 && (
        <div className="mb-5 flex flex-col gap-3">
          <PasteMarks title={title} outOf={outOf} learners={learners} onFill={fillIn} />
          {pasted && (
            <div role="status" data-testid="pasted-marks" className="rounded-field bg-surface-muted px-4 py-3 text-sm text-ink">
              <p className="font-semibold">{plural(pasted.count, "mark")} filled in. Check them, then press Save marks.</p>
              {pasted.problems.length > 0 && (
                <>
                  <p className="mt-2">Not filled in:</p>
                  <ul className="list-disc pl-5 [overflow-wrap:anywhere]">
                    {pasted.problems.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>
      )}
      <form
        ref={form}
        noValidate
        data-testid="mark-sheet"
        // onSubmit (instead of <form action>) stops React clearing the fields after saving.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setPasted(null);
          startTransition(() => formAction(data));
        }}
      >
        <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-4">
          <legend className="mb-4 text-sm text-ink-muted">Leave a mark empty for a learner who missed it. It won&apos;t count against them.</legend>
          <ul className="flex flex-col divide-y divide-line">
            {learners.map((l) => (
              <li key={l.id} className="flex items-center gap-3 py-2">
                <label htmlFor={`mark-${l.id}`} className="min-w-0 flex-1 truncate font-medium text-ink" title={`${l.lastName}, ${l.firstName}`}>{l.lastName}, {l.firstName}</label>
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
