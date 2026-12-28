import { PageHeader } from "@/components/ui/page-header";
import { sastToday } from "@/features/attendance/logic";
import { FundraiserForm } from "@/features/fundraisers/components/FundraiserForm";
import { FundraiserLinks } from "@/features/fundraisers/components/FundraiserLinks";
import { listFundraisers } from "@/features/fundraisers/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminFundraisersPage() {
  await requireRole("admin");
  const fundraisers = await listFundraisers();
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Fundraisers" subtitle="Class teachers record what each learner brings. Parents see the school's total only. EduFlow does not take payments." />
      <FundraiserForm today={sastToday(new Date())} />
      {fundraisers.length > 0 && <FundraiserLinks fundraisers={fundraisers} href="/admin/fundraisers" />}
    </div>
  );
}
