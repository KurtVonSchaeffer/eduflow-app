import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { formatSchoolDate } from "@/features/attendance/logic";
import { getClassWithStudents, isTaughtBy } from "@/features/classes/queries";
import { PrintButton } from "@/features/marks/components/PrintButton";
import { RemoveSlipButton } from "@/features/permission-slips/components/RemoveSlipButton";
import { SlipAnswers } from "@/features/permission-slips/components/SlipAnswers";
import { getSlip } from "@/features/permission-slips/queries";
import { requireRole } from "@/lib/auth";

export default async function ClassSlipPage({ params }: { params: Promise<{ id: string; slipId: string }> }) {
  const [{ id, slipId }, me] = await Promise.all([params, requireRole("teacher")]);
  const cls = await getClassWithStudents(id);
  if (!cls || !isTaughtBy(cls, me.id)) notFound();
  const found = await getSlip(slipId, cls.id);
  if (!found) notFound();
  const { slip, learners } = found;
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader
        title={slip.title}
        subtitle={`${cls.name}, ${formatSchoolDate(slip.onDate)}`}
        backHref={`/teacher/classes/${cls.id}/slips`}
        actions={slip.audience === "class" ? <RemoveSlipButton id={slip.id} title={slip.title} /> : undefined}
      />
      <PrintButton />
      <SlipAnswers slip={slip} learners={learners} />
    </div>
  );
}
