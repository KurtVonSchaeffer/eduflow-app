"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import { startTransition, useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { firstError } from "@/components/ui/form-styles";
import { IconButton } from "@/components/ui/icon-button";
import {
  addObservationType,
  moveObservationType,
  renameObservationType,
  setObservationTypeActive,
} from "@/features/grade-views/actions";
import { CATEGORY_LABEL, formatGradeRange, TYPE_LABEL_MAX, type ObservationType, type Phase } from "@/features/grade-views/logic";
import { INCIDENT_TYPES } from "@/features/incidents/schemas";
import type { ActionResult } from "@/lib/action-result";

type Group = { key: string; title: string; subtitle: string; types: ObservationType[] };

/** Add, rename, reorder and switch off the observation types teachers choose from. */
export function ObservationTypesEditor({ phases, types }: { phases: Phase[]; types: ObservationType[] }) {
  const sorted = [...types].sort((a, b) => a.position - b.position || a.label.localeCompare(b.label));
  const groups: Group[] = [
    ...phases.map((p) => ({
      key: p.id,
      title: p.name,
      subtitle: formatGradeRange(p.minGrade, p.maxGrade),
      types: sorted.filter((t) => t.phaseId === p.id),
    })),
    { key: "all", title: "All phases", subtitle: "Shown for every learner", types: sorted.filter((t) => t.phaseId === null) },
  ];

  return (
    <section className="flex flex-col gap-5 rounded-card bg-surface p-5 shadow-card sm:p-6" data-testid="observation-types-settings">
      <div>
        <h2 className="font-headline text-lg font-bold text-ink">Observation types</h2>
        <p className="text-sm text-ink-muted">
          Teachers pick from these when they log an entry for a learner in that phase. Each type belongs to a category. If a phase has no types switched on, teachers choose from the five categories instead.
        </p>
      </div>
      {groups.map((g) => (
        <div key={g.key} className="flex flex-col gap-2" data-testid={`types-${g.key}`}>
          <h3 className="flex flex-wrap items-baseline gap-x-2 text-sm font-bold text-ink">
            {g.title}
            <span className="text-xs font-medium text-ink-muted">{g.subtitle}</span>
          </h3>
          {g.types.length === 0 ? (
            <p className="text-sm text-ink-muted">No types yet.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {g.types.map((t, i) => (
                <TypeRow key={t.id} type={t} first={i === 0} last={i === g.types.length - 1} />
              ))}
            </ul>
          )}
        </div>
      ))}
      <AddTypeForm phases={phases} />
    </section>
  );
}

function TypeRow({ type, first, last }: { type: ObservationType; first: boolean; last: boolean }) {
  const [renameState, renameAction, renaming] = useActionState(renameObservationType.bind(null, type.id), null);
  const [pending, startAction] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<ActionResult<null>>) {
    setError(null);
    startAction(async () => {
      const r = await action();
      if (!r.ok) setError(r.error);
    });
  }

  function onRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => renameAction(data));
  }

  const message = error ?? firstError(renameState);
  return (
    <li className="flex flex-col gap-2 rounded-field bg-surface-muted/60 p-3" data-testid="observation-type">
      <div className="flex flex-wrap items-center gap-2">
        <form onSubmit={onRename} className="flex min-w-0 flex-1 items-center gap-2">
          <Input
            name="label"
            aria-label={`Name of ${type.label}`}
            defaultValue={type.label}
            maxLength={TYPE_LABEL_MAX}
            required
            className="min-w-0 flex-1 bg-surface"
          />
          <Button type="submit" variant="soft" loading={renaming} className="bg-surface">Rename</Button>
        </form>
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone={type.active ? "sky" : "neutral"}>{CATEGORY_LABEL[type.category]}</Chip>
          {!type.active && <Chip>Off</Chip>}
          <IconButton icon={ArrowUp} label={`Move ${type.label} up`} disabled={first || pending} onClick={() => run(() => moveObservationType(type.id, "up"))} />
          <IconButton icon={ArrowDown} label={`Move ${type.label} down`} disabled={last || pending} onClick={() => run(() => moveObservationType(type.id, "down"))} />
          <Button
            type="button"
            variant="ghost"
            loading={pending}
            onClick={() => run(() => setObservationTypeActive(type.id, !type.active))}
          >
            {type.active ? "Switch off" : "Switch on"}
          </Button>
        </div>
      </div>
      {message && <p role="alert" className="text-xs font-medium text-danger">{message}</p>}
      {renameState?.ok && <p role="status" className="text-xs font-medium text-success">Renamed.</p>}
    </li>
  );
}

function AddTypeForm({ phases }: { phases: Phase[] }) {
  const [state, formAction, pending] = useActionState(addObservationType, null);
  const fe = state && !state.ok ? state.fieldErrors : undefined;

  const formRef = useRef<HTMLFormElement>(null);

  // Clear the name after a successful add; keep what was typed when there is an error.
  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-3 border-t border-line pt-5" data-testid="add-observation-type" noValidate>
      <h3 className="text-sm font-bold text-ink">Add a type</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Name" error={fe?.label}>
          <Input name="label" maxLength={TYPE_LABEL_MAX} required />
        </Field>
        <Field label="Phase" error={fe?.phaseId}>
          <Select name="phaseId" defaultValue={phases[0]?.id ?? ""}>
            {phases.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option value="">All phases</option>
          </Select>
        </Field>
        <Field label="Category" error={fe?.category}>
          <Select name="category" defaultValue="positive">
            {INCIDENT_TYPES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
          </Select>
        </Field>
      </div>
      <FormError message={state && !state.ok && !fe ? state.error : undefined} />
      {state?.ok && <p role="status" className="rounded-field bg-success-soft px-4 py-3 text-sm font-medium text-success">Added.</p>}
      <Button type="submit" loading={pending} className="self-start">Add type</Button>
    </form>
  );
}
