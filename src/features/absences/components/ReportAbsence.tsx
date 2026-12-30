"use client";

import { Trash2 } from "lucide-react";
import { startTransition, useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Field, FormError, Input } from "@/components/ui/field";
import { IconButton } from "@/components/ui/icon-button";
import { toast } from "@/components/ui/toast";
import { cancelAbsence, reportAbsence } from "@/features/absences/actions";
import type { AbsenceReport } from "@/features/absences/queries";
import { REASON_MAX } from "@/features/absences/schemas";
import { formatSchoolDate } from "@/features/attendance/logic";
import { useT } from "@/lib/i18n/client";

/** Parent child page: say the child will be away, and see or take back what was reported. */
export function ReportAbsence({ studentId, firstName, today, reports, myId }: { studentId: string; firstName: string; today: string; reports: AbsenceReport[]; myId: string }) {
  const t = useT();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(reportAbsence.bind(null, studentId), null);
  const errors = state && !state.ok ? state.fieldErrors : undefined;
  const errorFor = (field: string) => errors?.[field]?.map(t.message);

  useEffect(() => {
    if (!state?.ok) return;
    toast({ title: t("Thank you. The school can see this now.") });
    formRef.current?.reset();
  }, [state, t]);

  return (
    <Card title={t("Report an absence")}>
      {reports.length > 0 && (
        <ul className="mb-5 flex flex-col gap-2" data-testid="absence-reports">
          {reports.map((r) => {
            const from = formatSchoolDate(r.fromDate, t.language);
            const days = r.fromDate === r.toDate ? from : t("{from} to {to}", { from, to: formatSchoolDate(r.toDate, t.language) });
            return (
              <li key={r.id} className="flex items-center gap-3 rounded-field bg-surface-muted px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{t("Away {days}", { days })}</p>
                  {r.reason && <p className="text-sm [overflow-wrap:anywhere] text-ink-muted">{r.reason}</p>}
                </div>
                {r.reportedBy === myId && (
                  <ConfirmDialog
                    trigger={<IconButton label={t("Take back absence {days}", { days })} icon={Trash2} variant="ghost" />}
                    title={t("Take back this absence?")}
                    description={t("The school will expect {name} as usual.", { name: firstName })}
                    confirmLabel={t("Take back")}
                    tone="danger"
                    onConfirm={async () => {
                      const result = await cancelAbsence(r.id);
                      toast(result.ok ? { title: t("Absence taken back.") } : { title: t.message(result.error), tone: "danger" });
                    }}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
      <form
        ref={formRef}
        noValidate
        data-testid="absence-form"
        className="flex flex-col gap-4"
        // onSubmit (instead of <form action>) stops React clearing the fields when the server returns an error.
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => formAction(data));
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("First day away")} error={errorFor("fromDate")}>
            <Input name="fromDate" type="date" required min={today} defaultValue={today} />
          </Field>
          <Field label={t("Last day away")} error={errorFor("toDate")}>
            <Input name="toDate" type="date" required min={today} defaultValue={today} />
          </Field>
        </div>
        <Field label={t("Reason (optional)")} hint={t("{name}'s teachers and the school office can see this.", { name: firstName })} error={errorFor("reason")}>
          <Input name="reason" maxLength={REASON_MAX} />
        </Field>
        <FormError message={state && !state.ok && !errors ? t.message(state.error) : undefined} />
        <Button type="submit" loading={pending} className="self-start">{t("Tell the school")}</Button>
      </form>
    </Card>
  );
}
