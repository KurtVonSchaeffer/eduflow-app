"use client";

import { startTransition, useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { formatSchoolDate } from "@/features/attendance/logic";
import { recordDetention } from "@/features/discipline/actions";
import type { Detention } from "@/features/discipline/queries";
import { DETENTION_TEXT_MAX, OUTCOMES, SUPERVISOR_MAX, type Outcome } from "@/features/discipline/schemas";
import type { ActionResult } from "@/lib/action-result";

/** Says what happened at a detention. Before the day it can only be cancelled. */
export function RecordOutcome({ detention, today, myName }: { detention: Detention; today: string; myName: string }) {
  const [open, setOpen] = useState(false);
  const upcoming = detention.heldOn > today;
  const label = detention.outcome ? "Correct" : upcoming ? "Cancel detention" : "Record";
  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      trigger={<Button type="button" variant="soft" size="sm">{label}</Button>}
      title={upcoming ? "Cancel this detention?" : "What happened?"}
      description={`Detention on ${formatSchoolDate(detention.heldOn)}.${upcoming ? " It stays on the learner's record as cancelled." : ""}`}
    >
      <OutcomeForm detention={detention} upcoming={upcoming} myName={myName} onDone={() => setOpen(false)} />
    </Dialog>
  );
}

function OutcomeForm({ detention, upcoming, myName, onDone }: { detention: Detention; upcoming: boolean; myName: string; onDone: () => void }) {
  const [outcome, setOutcome] = useState<Outcome>(upcoming ? "cancelled" : (detention.outcome ?? "attended"));
  const [state, formAction, pending] = useActionState(async (prev: ActionResult<null> | null, form: FormData) => {
    const result = await recordDetention(detention.id, prev, form);
    if (result.ok) {
      toast({ title: "Detention updated." });
      onDone();
    }
    return result;
  }, null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      {upcoming ? (
        <input type="hidden" name="outcome" value="cancelled" />
      ) : (
        <Field label="Did the learner come?" error={errors?.outcome}>
          <Select name="outcome" value={outcome} onChange={(e) => setOutcome(e.target.value as Outcome)}>
            {Object.entries(OUTCOMES).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </Select>
        </Field>
      )}
      {outcome !== "cancelled" && (
        <Field label="Supervised by" error={errors?.supervisor}>
          <Input name="supervisor" required maxLength={SUPERVISOR_MAX} defaultValue={detention.supervisor || myName} />
        </Field>
      )}
      <Field label="Note (optional)" error={errors?.note}>
        <Textarea name="note" rows={2} maxLength={DETENTION_TEXT_MAX} defaultValue={detention.note} />
      </Field>
      <FormError message={state && !state.ok && !errors ? state.error : undefined} />
      <Button type="submit" loading={pending} className="self-start">{upcoming ? "Cancel detention" : "Save"}</Button>
    </form>
  );
}
