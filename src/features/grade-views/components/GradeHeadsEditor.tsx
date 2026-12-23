"use client";

import { X } from "lucide-react";
import { startTransition, useActionState, useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Field, FormError, Select } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { formatGrade, GRADE_OPTIONS, type GradeOption } from "@/features/classes/grade";
import { addGradeHead, removeGradeHead } from "@/features/grade-views/actions";
import type { GradeHeadRow } from "@/features/grade-views/queries";

/** Assign and remove grade heads: teachers who can see every class in a grade (read-only). */
export function GradeHeadsEditor({
  heads,
  teachers,
  gradeOptions = GRADE_OPTIONS,
}: {
  heads: GradeHeadRow[];
  teachers: { id: string; fullName: string }[];
  gradeOptions?: GradeOption[];
}) {
  const [state, formAction, adding] = useActionState(addGradeHead, null);
  const [removing, startRemove] = useTransition();
  const [removeError, setRemoveError] = useState<string | null>(null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <section className="flex flex-col gap-4 rounded-card bg-surface p-5 shadow-card sm:p-6" data-testid="grade-heads">
      <div>
        <h2 className="font-headline text-lg font-bold text-ink">Grade heads</h2>
        <p className="text-sm text-ink-muted">
          A grade head can see every class, learner and entry in their grade under &ldquo;My grade&rdquo;. They cannot change anything in classes they don&apos;t teach.
        </p>
      </div>

      {heads.length === 0 ? (
        <p className="text-sm text-ink-muted">No grade heads yet.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {heads.map((h) => (
            <li key={`${h.profileId}-${h.grade}`} className="flex items-center justify-between gap-3 rounded-field bg-surface-muted/60 py-1 pr-1 pl-4" data-testid="grade-head">
              <span className="min-w-0 truncate text-sm text-ink">
                <span className="font-semibold">{formatGrade(h.grade)}</span> · {h.fullName}
              </span>
              <IconButton
                icon={X}
                variant="ghost"
                label={`Remove ${h.fullName} as head of ${formatGrade(h.grade)}`}
                disabled={removing}
                onClick={() =>
                  startRemove(async () => {
                    const r = await removeGradeHead(h.profileId, h.grade);
                    setRemoveError(r.ok ? null : r.error);
                  })
                }
              />
            </li>
          ))}
        </ul>
      )}
      <FormError message={removeError ?? undefined} />

      {teachers.length === 0 ? (
        <p className="text-sm text-ink-muted">Invite a teacher first, then you can make them a grade head.</p>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-3 border-t border-line pt-4" noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Teacher" error={fe?.profileId}>
              <Select name="profileId" defaultValue="" required>
                <option value="" disabled>Choose a teacher</option>
                {teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}
              </Select>
            </Field>
            <Field label="Grade" error={fe?.grade}>
              <Select name="grade" defaultValue="" required>
                <option value="" disabled>Choose a grade</option>
                {gradeOptions.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
              </Select>
            </Field>
          </div>
          <FormError message={state && !state.ok && !fe ? state.error : undefined} />
          {state?.ok && <p role="status" className="rounded-field bg-success-soft px-4 py-3 text-sm font-medium text-success">Grade head added.</p>}
          <Button type="submit" loading={adding} className="self-start">Add grade head</Button>
        </form>
      )}
    </section>
  );
}
