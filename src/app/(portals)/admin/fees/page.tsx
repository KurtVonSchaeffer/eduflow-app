import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listAudienceOptions } from "@/features/announcements/queries";
import { formatSchoolDate, sastToday } from "@/features/attendance/logic";
import { ChargeFeesForm } from "@/features/fees/components/ChargeFeesForm";
import { PaymentDetailsForm } from "@/features/fees/components/PaymentDetailsForm";
import { RemindFeesButton } from "@/features/fees/components/RemindFeesButton";
import { RemoveFeeButton } from "@/features/fees/components/RemoveFeeButton";
import { balanceLabel, formatRand } from "@/features/fees/money";
import { getLastFeeReminder, listFeeBalances, listFeeBatches } from "@/features/fees/queries";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";
import { formatDate, plural } from "@/lib/format";

// Charging a whole school emails its parents a few a second after the save (see send-contact-alerts.ts).
export const maxDuration = 300;

export default async function AdminFeesPage() {
  const profile = await requireRole("admin");
  const [balances, batches, options, school, lastReminder] = await Promise.all([
    listFeeBalances(),
    listFeeBatches(),
    listAudienceOptions(),
    profile.school_id ? getSchool(profile.school_id) : null,
    getLastFeeReminder(),
  ]);
  const owing = balances.filter((b) => b.balanceCents > 0);
  const owed = owing.reduce((sum, b) => sum + b.balanceCents, 0);
  const overdue = balances.reduce((sum, b) => sum + b.overdueCents, 0);
  const canRemind = balances.some((b) => b.overdueCents > 0 && !b.withdrawn && !b.arrangement);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="School fees" subtitle="Charge fees and record payments. Parents see their own child's account. EduFlow does not take payments." actions={<Button asChild variant="soft"><Link href="/admin/fees/structure">Fee structure</Link></Button>} />
      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <ChargeFeesForm options={options} today={sastToday(new Date())} />
        <PaymentDetailsForm details={school?.fee_payment_details ?? null} />
      </div>
      <section className="flex flex-col gap-3" aria-labelledby="fee-balances">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="fee-balances" className="font-headline text-xl font-extrabold text-ink">Balances</h2>
            <p className="text-sm text-ink-muted" data-testid="fees-owed">
              {owing.length === 0 ? "Nothing is owing." : `${formatRand(owed)} owing from ${plural(owing.length, "learner")}, of which ${formatRand(overdue)} is overdue. Open a learner to record a payment.`}
              {lastReminder && ` Last reminder: ${formatDate(lastReminder)}.`}
            </p>
          </div>
          {canRemind && <RemindFeesButton />}
        </div>
        <DataTable
          caption="Learners with a balance"
          rows={balances}
          rowKey={(b) => b.studentId}
          empty={<EmptyState illustration="check" title="Every account is settled" />}
          columns={[
            {
              key: "learner",
              header: "Learner",
              cell: (b) => (
                <Link href={`/admin/students/${b.studentId}`} className="font-semibold text-ink underline underline-offset-4">{b.studentName}</Link>
              ),
            },
            { key: "number", header: "Admission number", cell: (b) => b.admissionNumber },
            { key: "class", header: "Class", cell: (b) => (b.withdrawn ? "Withdrawn" : (b.className ?? "No class")) },
            { key: "balance", header: "Balance", cell: (b) => <span className="font-semibold tabular-nums">{balanceLabel(b.balanceCents)}</span> },
            {
              key: "overdue",
              header: "Overdue",
              cell: (b) => (
                <span className="tabular-nums">
                  {b.overdueCents > 0 ? formatRand(b.overdueCents) : "No"}
                  {b.arrangement && <span className="block text-xs text-ink-muted">Payment arrangement</span>}
                </span>
              ),
            },
          ]}
        />
      </section>
      {batches.length > 0 && (
        <Card title="Fees charged">
          <ul className="flex flex-col divide-y divide-line" data-testid="fee-batches">
            {batches.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block text-sm font-medium [overflow-wrap:anywhere] text-ink">{b.description}</span>
                  <span className="block text-xs text-ink-muted">
                    {formatRand(b.amountCents)} each · {b.chargedTo} · {plural(b.learners, "learner")} · {formatSchoolDate(b.date)}
                    {b.dueDate && ` · Due ${formatSchoolDate(b.dueDate)}`}
                  </span>
                </span>
                <RemoveFeeButton kind="batch" id={b.id} name={b.description} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
