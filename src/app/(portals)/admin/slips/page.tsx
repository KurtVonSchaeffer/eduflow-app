import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { listAudienceOptions } from "@/features/announcements/queries";
import { sastToday } from "@/features/attendance/logic";
import { SlipForm } from "@/features/permission-slips/components/SlipForm";
import { SlipLinks } from "@/features/permission-slips/components/SlipLinks";
import { listSlips } from "@/features/permission-slips/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminSlipsPage() {
  await requireRole("admin");
  const [slips, options] = await Promise.all([listSlips(), listAudienceOptions()]);
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title="Permission slips" subtitle="Parents answer yes or no in EduFlow. Teachers can ask their own classes too." />
      <SlipForm today={sastToday(new Date())} target={{ options }} />
      {slips.length === 0 ? <EmptyState illustration="folder" title="No permission slips yet" body="Ask for the first one above." /> : <SlipLinks slips={slips} href="/admin/slips" />}
    </div>
  );
}
