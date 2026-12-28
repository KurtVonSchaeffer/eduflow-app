import { notFound } from "next/navigation";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { getClassWithStudents, isTaughtBy } from "@/features/classes/queries";
import { FundraiserLinks } from "@/features/fundraisers/components/FundraiserLinks";
import { listFundraisers } from "@/features/fundraisers/queries";
import { requireRole } from "@/lib/auth";

export default async function ClassFundraisersPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, me] = await Promise.all([params, requireRole("teacher")]);
  const cls = await getClassWithStudents(id);
  if (!cls || !isTaughtBy(cls, me.id)) notFound(); // grade heads can read other classes in their grade
  const fundraisers = await listFundraisers();
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <PageHeader title={`Fundraisers for ${cls.name}`} subtitle="Open one to record what each learner brought. The amounts shown are for the whole school." backHref={`/teacher/classes/${cls.id}`} />
      {fundraisers.length === 0 ? (
        <EmptyState illustration="folder" title="No fundraisers" body="The school office adds them." />
      ) : (
        <FundraiserLinks fundraisers={fundraisers} href={`/teacher/classes/${cls.id}/fundraisers`} />
      )}
    </div>
  );
}
