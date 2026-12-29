"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { formatSchoolDate } from "@/features/attendance/logic";
import { answerSlip } from "@/features/permission-slips/actions";
import type { ParentSlip } from "@/features/permission-slips/queries";

/** Dashboard card for parents: a yes or no for each child. Nothing when there are no slips. */
export function ParentSlips({ slips, today }: { slips: ParentSlip[]; today: string }) {
  if (slips.length === 0) return null;
  return (
    <Card title="Permission slips">
      <ul className="flex flex-col divide-y divide-line" data-testid="parent-slips">
        {slips.map((s) => <SlipRow key={`${s.slipId}-${s.studentId}`} slip={s} open={s.answerBy >= today} />)}
      </ul>
    </Card>
  );
}

function SlipRow({ slip: s, open }: { slip: ParentSlip; open: boolean }) {
  const [pending, startTransition] = useTransition();
  const answer = (allowed: boolean) =>
    startTransition(async () => {
      const result = await answerSlip(s.slipId, s.studentId, allowed);
      toast(result.ok ? { title: "Your answer is saved." } : { title: result.error, tone: "danger" });
    });
  const about = <span className="sr-only">{` (${s.title}: ${s.firstName})`}</span>;
  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div>
        <p className="font-semibold [overflow-wrap:anywhere] text-ink">{`${s.title}: ${s.firstName}`}</p>
        <p className="text-sm text-ink-muted">{formatSchoolDate(s.onDate)}</p>
      </div>
      <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{s.details}</p>
      <p className="text-sm text-ink" role="status">
        {s.allowed === null ? (
          open ? `Please answer by ${formatSchoolDate(s.answerBy)}.` : "The time to answer has passed. Please contact the school."
        ) : (
          <>
            <span className="font-semibold">{s.allowed ? `Yes, ${s.firstName} may take part.` : `No, ${s.firstName} may not take part.`}</span>
            {!s.answeredByYou && " Another parent answered."}
            {open ? ` You can change this until ${formatSchoolDate(s.answerBy)}.` : " To change this, contact the school."}
          </>
        )}
      </p>
      {open && (
        <div className="flex flex-wrap gap-2">
          {s.allowed !== true && <Button disabled={pending} onClick={() => answer(true)}>{s.allowed === null ? "Yes, I agree" : "Change to yes"}{about}</Button>}
          {s.allowed !== false && <Button variant="soft" disabled={pending} onClick={() => answer(false)}>{s.allowed === null ? "No" : "Change to no"}{about}</Button>}
        </div>
      )}
    </li>
  );
}
