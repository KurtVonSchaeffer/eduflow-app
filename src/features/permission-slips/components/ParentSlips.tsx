"use client";

import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { formatSchoolDate } from "@/features/attendance/logic";
import { answerSlip } from "@/features/permission-slips/actions";
import type { ParentSlip } from "@/features/permission-slips/queries";
import { useT } from "@/lib/i18n/client";

/** Dashboard card for parents: a yes or no for each child. Nothing when there are no slips. */
export function ParentSlips({ slips, today }: { slips: ParentSlip[]; today: string }) {
  const t = useT();
  if (slips.length === 0) return null;
  return (
    <Card title={t("Permission slips")}>
      <ul className="flex flex-col divide-y divide-line" data-testid="parent-slips">
        {slips.map((s) => <SlipRow key={`${s.slipId}-${s.studentId}`} slip={s} open={s.answerBy >= today} />)}
      </ul>
    </Card>
  );
}

function SlipRow({ slip: s, open }: { slip: ParentSlip; open: boolean }) {
  const t = useT();
  const [pending, startTransition] = useTransition();
  const answerBy = formatSchoolDate(s.answerBy, t.language);
  const answer = (allowed: boolean) =>
    startTransition(async () => {
      const result = await answerSlip(s.slipId, s.studentId, allowed);
      toast(result.ok ? { title: t("Your answer is saved.") } : { title: t.message(result.error), tone: "danger" });
    });
  const about = <span className="sr-only">{` (${s.title}: ${s.firstName})`}</span>;
  return (
    <li className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0">
      <div>
        <p className="font-semibold [overflow-wrap:anywhere] text-ink">{`${s.title}: ${s.firstName}`}</p>
        <p className="text-sm text-ink-muted">{formatSchoolDate(s.onDate, t.language)}</p>
      </div>
      <p className="text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-ink">{s.details}</p>
      <p className="text-sm text-ink" role="status">
        {s.allowed === null ? (
          open ? t("Please answer by {date}.", { date: answerBy }) : t("The time to answer has passed. Please contact the school.")
        ) : (
          <>
            <span className="font-semibold">{t(s.allowed ? "Yes, {name} may take part." : "No, {name} may not take part.", { name: s.firstName })}</span>
            {!s.answeredByYou && ` ${t("Another parent answered.")}`}
            {` ${open ? t("You can change this until {date}.", { date: answerBy }) : t("To change this, contact the school.")}`}
          </>
        )}
      </p>
      {open && (
        <div className="flex flex-wrap gap-2">
          {s.allowed !== true && <Button disabled={pending} onClick={() => answer(true)}>{t(s.allowed === null ? "Yes, I agree" : "Change to yes")}{about}</Button>}
          {s.allowed !== false && <Button variant="soft" disabled={pending} onClick={() => answer(false)}>{t(s.allowed === null ? "No" : "Change to no")}{about}</Button>}
        </div>
      )}
    </li>
  );
}
