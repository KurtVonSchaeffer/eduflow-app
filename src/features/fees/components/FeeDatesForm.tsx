"use client";

import { startTransition, useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { saveFeeDates } from "@/features/fees/structure-actions";
import { MAX_PAYMENTS, SCHEDULES, TERMS, type Schedule } from "@/features/fees/structure-schemas";

const PAYMENTS = Array.from({ length: MAX_PAYMENTS - 1 }, (_, i) => i + 2);
const DEFAULT_PAYMENTS = 10;

/** When a year's fees must be paid. */
export function FeeDatesForm({ year, saved }: { year: number; saved: boolean }) {
  const [state, formAction, pending] = useActionState(saveFeeDates, null);
  const [schedule, setSchedule] = useState<Schedule>("month");
  const errors = state && !state.ok ? state.fieldErrors : undefined;

  useEffect(() => {
    if (state?.ok) toast({ title: "Due dates saved." });
  }, [state]);

  return (
    <form
      noValidate
      data-testid="fee-dates-form"
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      <input type="hidden" name="year" value={year} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="How are fees paid?" error={errors?.schedule}>
          <Select name="schedule" value={schedule} onChange={(e) => setSchedule(e.target.value as Schedule)}>
            {Object.entries(SCHEDULES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </Field>
        {schedule === "term" ? (
          Array.from({ length: TERMS }, (_, i) => (
            <Field key={i} label={`Term ${i + 1} due date`} error={errors?.[`date${i + 1}`]}>
              <Input name={`date${i + 1}`} type="date" required min={`${year}-01-01`} max={`${year}-12-31`} />
            </Field>
          ))
        ) : (
          <Field label={schedule === "month" ? "First due date" : "Due date"} hint={schedule === "month" ? "The rest are on the same day of each month." : undefined} error={errors?.date1}>
            <Input name="date1" type="date" required min={`${year}-01-01`} max={`${year}-12-31`} />
          </Field>
        )}
        {schedule === "month" && (
          <Field label="Number of payments" error={errors?.payments}>
            <Select name="payments" defaultValue={DEFAULT_PAYMENTS}>
              {PAYMENTS.map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </Field>
        )}
      </div>
      <FormError message={state && !state.ok && !errors ? state.error : undefined} />
      <Button type="submit" variant={saved ? "soft" : "primary"} loading={pending} className="self-start">{saved ? "Change due dates" : "Save due dates"}</Button>
    </form>
  );
}
