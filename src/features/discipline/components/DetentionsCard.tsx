"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Chip } from "@/components/ui/chip";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { formatSchoolDate } from "@/features/attendance/logic";
import { giveDetention } from "@/features/discipline/actions";
import type { Detention } from "@/features/discipline/queries";
import { DETENTION_TEXT_MAX, OUTCOMES } from "@/features/discipline/schemas";
import { RecordOutcome } from "./RecordOutcome";

const TONE = { attended: "mint", missed: "rose", cancelled: "neutral" } as const;

type DetentionsCardProps = {
  studentId: string;
  detentions: Detention[];
  today: string;
  myName: string;
  canGive?: boolean;
  /** Admins can change an outcome that was already recorded. */
  canCorrect?: boolean;
};

/** Staff only: a learner's detentions, giving a new one, and recording whether they came. */
export function DetentionsCard({ studentId, detentions, today, myName, canGive = false, canCorrect = false }: DetentionsCardProps) {
  return (
    <Card title="Detention">
      <div className="flex flex-col gap-5">
        {detentions.length > 0 ? (
          <ul className="flex flex-col divide-y divide-line" data-testid="detentions">
            {detentions.map((d) => (
              <li key={d.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0">
                <div className="min-w-0 flex-1 basis-56">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-ink">{formatSchoolDate(d.heldOn)}</p>
                    <Chip tone={d.outcome ? TONE[d.outcome] : "sky"}>{d.outcome ? OUTCOMES[d.outcome] : d.heldOn > today ? "Coming up" : "Not recorded yet"}</Chip>
                  </div>
                  <p className="mt-1 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{d.reason}</p>
                  <p className="mt-1 text-sm [overflow-wrap:anywhere] text-ink-muted">
                    {[d.givenBy && `Given by ${d.givenBy}.`, d.supervisor && `Supervised by ${d.supervisor}.`, d.note].filter(Boolean).join(" ")}
                  </p>
                </div>
                {(!d.outcome || canCorrect) && <RecordOutcome detention={d} today={today} myName={myName} />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-muted">No detentions.</p>
        )}
        {canGive && <GiveDetention studentId={studentId} today={today} />}
      </div>
    </Card>
  );
}

function GiveDetention({ studentId, today }: { studentId: string; today: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(giveDetention.bind(null, studentId), null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (!state?.ok) return;
    toast({ title: "Detention added." });
    formRef.current?.reset();
  }, [state]);

  return (
    <form
      ref={formRef}
      noValidate
      data-testid="detention-form"
      className="flex flex-col gap-4 border-t border-line pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      <Field label="Date of detention" error={errors?.heldOn} className="sm:max-w-56">
        <Input name="heldOn" type="date" required defaultValue={today} />
      </Field>
      <Field label="Reason" hint="Staff only. It cannot be changed or deleted afterwards." error={errors?.reason}>
        <Textarea name="reason" required rows={2} maxLength={DETENTION_TEXT_MAX} />
      </Field>
      <FormError message={state && !state.ok && !errors ? state.error : undefined} />
      <Button type="submit" variant="soft" loading={pending} className="self-start">Give detention</Button>
    </form>
  );
}
