"use client";

import { useActionState, useState, useTransition } from "react";
import { approveIncident, rejectIncident, withdrawIncident } from "@/features/incidents/actions";
import type { IncidentStatus } from "@/features/incidents/queries";
import { cardClass, fieldClass, firstError, labelClass, linkButtonClass, primaryButtonClass } from "@/components/ui/form-styles";

export function ReviewPanel({ id, status, title }: { id: string; status: IncidentStatus; title: string }) {
  const [approveState, approveAction, approving] = useActionState(approveIncident.bind(null, id), null);
  const [rejectState, rejectAction, rejecting] = useActionState(rejectIncident.bind(null, id), null);
  const [withdrawing, startWithdraw] = useTransition();
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  if (status === "approved") {
    return (
      <section className={`${cardClass} space-y-2`}>
        <p className="text-sm text-on-surface-variant">Parents can see the summary above. Withdraw it if it was shared in error.</p>
        <button
          type="button"
          disabled={withdrawing}
          className={linkButtonClass}
          onClick={() => {
            if (!window.confirm("Withdraw this update from parents? They will no longer see it.")) return;
            startWithdraw(async () => {
              const r = await withdrawIncident(id);
              setWithdrawError(r.ok ? null : r.error);
            });
          }}
        >
          Withdraw from parents
        </button>
        {withdrawError && <p role="alert" className="text-sm font-semibold text-[#93000a]">{withdrawError}</p>}
      </section>
    );
  }
  if (status !== "submitted") return null;

  const approveError = firstError(approveState);
  const rejectError = firstError(rejectState);
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <form action={approveAction} className={`${cardClass} space-y-3`}>
        <h2 className="font-headline font-bold text-base text-on-surface">Approve and share</h2>
        <label htmlFor="parentSummary" className={labelClass}>What parents will see</label>
        <p className="text-xs text-on-surface-variant">
          Parents will also see the title: <span className="font-semibold text-on-surface">&ldquo;{title}&rdquo;</span>
        </p>
        <textarea
          id="parentSummary"
          name="parentSummary"
          rows={6}
          placeholder="Write a short, factual note for the family. Don't name other children or include staff-only detail."
          className={fieldClass}
        />
        <p className="text-xs text-on-surface-variant">The teacher&apos;s description above stays staff-only.</p>
        {approveError && <p role="alert" className="text-sm font-semibold text-[#93000a]">{approveError}</p>}
        <button type="submit" disabled={approving} className={primaryButtonClass}>{approving ? "Sharing…" : "Approve and share"}</button>
      </form>
      <form action={rejectAction} className={`${cardClass} space-y-3`}>
        <h2 className="font-headline font-bold text-base text-on-surface">Send back to teacher</h2>
        <label htmlFor="reviewNote" className={labelClass}>Note to the teacher</label>
        <textarea id="reviewNote" name="reviewNote" rows={6} className={fieldClass} />
        {rejectError && <p role="alert" className="text-sm font-semibold text-[#93000a]">{rejectError}</p>}
        <button type="submit" disabled={rejecting} className={primaryButtonClass}>{rejecting ? "Sending…" : "Request changes"}</button>
      </form>
    </div>
  );
}
