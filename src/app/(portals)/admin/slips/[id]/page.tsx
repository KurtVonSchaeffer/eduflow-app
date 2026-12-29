import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { formatSchoolDate, sastToday } from "@/features/attendance/logic";
import { PrintButton } from "@/features/marks/components/PrintButton";
import { RemindButton } from "@/features/permission-slips/components/RemindButton";
import { RemoveSlipButton } from "@/features/permission-slips/components/RemoveSlipButton";
import { SlipAnswers } from "@/features/permission-slips/components/SlipAnswers";
import { getSlip } from "@/features/permission-slips/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminSlipPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }] = await Promise.all([params, requireRole("admin")]);
  const found = await getSlip(id);
  if (!found) notFound();
  const { slip, learners } = found;
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title={slip.title} subtitle={`${slip.forWhom}, ${formatSchoolDate(slip.onDate)}`} backHref="/admin/slips" actions={<RemoveSlipButton id={slip.id} title={slip.title} />} />
      <div className="flex flex-wrap gap-2 print:hidden">
        <PrintButton />
        {slip.answerBy >= sastToday(new Date()) && learners.some((l) => l.allowed === null) && <RemindButton id={slip.id} />}
      </div>
      <SlipAnswers slip={slip} learners={learners} showClass />
    </div>
  );
}
