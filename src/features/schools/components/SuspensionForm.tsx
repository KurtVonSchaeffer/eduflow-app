"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Input } from "@/components/ui/field";
import { addDays } from "@/features/attendance/logic";
import { setReadOnlyFrom } from "@/features/schools/actions";
import { isViewOnly, WARNING_DAYS } from "@/features/schools/suspension";
import { formatDate } from "@/lib/format";

export function SuspensionForm({ schoolId, readOnlyFrom, today }: { schoolId: string; readOnlyFrom: string | null; today: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string>();
  const [date, setDate] = useState(addDays(today, WARNING_DAYS));

  function save(value: string | null) {
    setError(undefined);
    startTransition(async () => {
      const result = await setReadOnlyFrom(schoolId, value);
      if (!result.ok) setError(result.error);
    });
  }

  if (readOnlyFrom) {
    return (
      <Card title={isViewOnly(readOnlyFrom, today) ? "This school is suspended" : "Suspension planned"}>
        <div className="flex flex-col items-start gap-4">
          <p className="text-sm text-ink-muted">
            {isViewOnly(readOnlyFrom, today)
              ? `View-only since ${formatDate(readOnlyFrom)}. Everyone can read and export, but nothing can be added or changed.`
              : `View-only from ${formatDate(readOnlyFrom)}. Until then everything works, and staff see a warning.`}
          </p>
          <FormError message={error} />
          <Button loading={pending} onClick={() => save(null)}>Restore school</Button>
        </div>
      </Card>
    );
  }
  return (
    <Card title="Suspend this school">
      <form
        noValidate
        data-testid="suspension-form"
        className="flex flex-col items-start gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          save(date);
        }}
      >
        <p className="text-sm text-ink-muted">
          From this day everyone can still sign in, read and export, but nothing can be added or changed, including attendance and incidents. Staff are warned until then. Nothing is deleted.
        </p>
        <Field label="View-only from">
          <Input name="readOnlyFrom" type="date" required min={today} value={date} onChange={(event) => {
            setDate(event.target.value);
            setError(undefined);
          }} />
        </Field>
        <FormError message={error} />
        <Button type="submit" variant="soft" loading={pending}>Suspend school</Button>
      </form>
    </Card>
  );
}
