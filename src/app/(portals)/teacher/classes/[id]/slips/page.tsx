import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { sastToday } from "@/features/attendance/logic";
import { getClassWithStudents, isTaughtBy } from "@/features/classes/queries";
import { SlipForm } from "@/features/permission-slips/components/SlipForm";
import { SlipLinks } from "@/features/permission-slips/components/SlipLinks";
import { listSlips } from "@/features/permission-slips/queries";
import { requireRole } from "@/lib/auth";

export default async function ClassSlipsPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, requireRole("teacher")]);
  const cls = await getClassWithStudents(id);
  if (!cls || !isTaughtBy(cls, me.id)) notFound(); // grade heads can read other classes in their grade
  const slips = await listSlips(cls);
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title={`Permission slips for ${cls.name}`} subtitle="Parents of this class answer yes or no in EduFlow." backHref={`/teacher/classes/${cls.id}`} />
      {!cls.archived_at && <SlipForm today={sastToday(new Date())} target={{ classId: cls.id }} />}
      {slips.length === 0 ? <EmptyState illustration="folder" title="No permission slips yet" body="Slips from you and the school office appear here." /> : <SlipLinks slips={slips} href={`/teacher/classes/${cls.id}/slips`} />}
    </div>
  );
}
