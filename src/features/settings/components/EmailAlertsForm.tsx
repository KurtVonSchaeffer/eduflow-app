"use client";

import { useActionState, useId } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { firstError } from "@/components/ui/form-styles";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/cn";
import { useT } from "@/lib/i18n/client";

type Action = (prev: ActionResult<{ enabled: boolean }> | null, form: FormData) => Promise<ActionResult<{ enabled: boolean }>>;

/** One email-alert switch with a save button. Shared by the admin, teacher and parent settings pages. */
export function EmailAlertsForm({
  action,
  name,
  label,
  hint,
  enabled,
  onMessage,
  offMessage,
  testId,
  title,
}: {
  action: Action;
  name: string;
  label: string;
  hint: string;
  enabled: boolean;
  onMessage: string;
  offMessage: string;
  testId: string;
  title?: string;
}) {
  const t = useT();
  const [state, formAction, pending] = useActionState(action, null);
  const hintId = useId();
  const error = firstError(state);
  const message = state?.ok ? (state.data.enabled ? onMessage : offMessage) : error && t.message(error);

  return (
    <form action={formAction} className="flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card sm:p-6" data-testid={testId}>
      <h2 className="font-headline text-lg font-bold text-ink">{title ?? t("Email alerts")}</h2>
      <div>
        <Checkbox name={name} label={<span className="font-semibold">{label}</span>} defaultChecked={enabled} aria-describedby={hintId} />
        <p id={hintId} className="pl-8 text-xs text-ink-muted">{hint}</p>
      </div>
      {message && (
        <p role="status" className={cn("rounded-field px-4 py-3 text-sm font-medium", state?.ok ? "bg-success-soft text-success" : "bg-danger-soft text-danger")}>
          {message}
        </p>
      )}
      <Button type="submit" loading={pending} className="self-start">
        {t("Save")}
      </Button>
    </form>
  );
}
