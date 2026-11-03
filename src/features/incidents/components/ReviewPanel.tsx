"use client";

import { Lightbulb, Mail } from "lucide-react";
import { useActionState, useState, useTransition } from "react";
import { approveIncident, rejectIncident, withdrawIncident } from "@/features/incidents/actions";
import type { IncidentStatus } from "@/features/incidents/queries";
import { Button } from "@/components/ui/button";
import { Field, FormError, Textarea } from "@/components/ui/field";
import { firstError } from "@/components/ui/form-styles";

export function ReviewPanel({
  id,
  status,
  title,
  parentsEmailed,
  guidance,
}: {
  id: string;
  status: IncidentStatus;
  title: string;
  /** Parents emailed about this update; shown once approved. */
  parentsEmailed?: number;
  /** The learner's phase wording guidance, shown above the (always empty) summary box. */
  guidance?: { phaseName: string; text: string } | null;
}) {
  const [approveState, approveAction, approving] = useActionState(approveIncident.bind(null, id), null);
  const [rejectState, rejectAction, rejecting] = useActionState(rejectIncident.bind(null, id), null);
  const [withdrawing, startWithdraw] = useTransition();
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  if (status === "approved") {
    return (
      <section className="flex flex-col items-start gap-3 rounded-card bg-surface p-5 shadow-card sm:p-6">
        <p className="text-sm text-ink-muted">Parents can see the summary above. Withdraw it if it was shared in error.</p>
        {parentsEmailed !== undefined && (
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-ink" data-testid="parents-emailed">
            <Mail className="size-4" aria-hidden />
            Parents emailed: {parentsEmailed}
          </p>
        )}
        <Button
          variant="soft"
          loading={withdrawing}
          onClick={() => {
            if (!window.confirm("Withdraw this update from parents? They will no longer see it.")) return;
            startWithdraw(async () => {
              const r = await withdrawIncident(id);
              setWithdrawError(r.ok ? null : r.error);
            });
          }}
        >
          Withdraw from parents
        </Button>
        <FormError message={withdrawError ?? undefined} />
      </section>
    );
  }
  if (status !== "submitted") return null;

  const approveError = firstError(approveState);
  const rejectError = firstError(rejectState);
  return (
    <div className="flex flex-col gap-4">
      <form action={approveAction} className="flex flex-col gap-3 rounded-card bg-gradient-to-br from-mint-from to-mint-to p-5 sm:p-6">
        <h2 className="font-headline text-lg font-bold text-ink">Approve and share</h2>
        <p className="text-xs text-ink/75">
          Parents will also see the title: <span className="font-semibold text-ink">&ldquo;{title}&rdquo;</span>
        </p>
        {guidance && guidance.text.trim() && (
          <aside className="flex gap-3 rounded-field bg-surface/70 p-4" data-testid="parent-wording-guidance" aria-label="Wording guidance">
            <Lightbulb aria-hidden className="mt-0.5 size-4 shrink-0 text-ink" />
            <div className="min-w-0 text-sm text-ink">
              <p className="font-semibold">Writing for {guidance.phaseName}</p>
              <p className="whitespace-pre-wrap">{guidance.text}</p>
            </div>
          </aside>
        )}
        <Field label="What parents will see" hint="The teacher's description stays staff-only." error={approveError ?? undefined}>
          <Textarea
            name="parentSummary"
            rows={6}
            placeholder="Write a short, factual note for the family. Don't name other children or include staff-only detail."
            className="bg-surface"
          />
        </Field>
        <Button type="submit" loading={approving} className="self-start">Approve and share</Button>
      </form>
      <form action={rejectAction} className="flex flex-col gap-3 rounded-card bg-surface p-5 shadow-card sm:p-6">
        <h2 className="font-headline text-lg font-bold text-ink">Send back to teacher</h2>
        <Field label="Note to the teacher" error={rejectError ?? undefined}>
          <Textarea name="reviewNote" rows={4} />
        </Field>
        <Button type="submit" variant="soft" loading={rejecting} className="self-start">Request changes</Button>
      </form>
    </div>
  );
}
