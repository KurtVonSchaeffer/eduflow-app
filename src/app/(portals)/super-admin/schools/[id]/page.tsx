import { PageHeader } from "@/components/ui/page-header";
import { notFound } from "next/navigation";
import { sastToday } from "@/features/attendance/logic";
import { SuspensionForm } from "@/features/schools/components/SuspensionForm";
import { getSchool } from "@/features/schools/queries";
import { InviteStaffForm } from "@/features/staff/components/InviteStaffForm";
import { StaffTable } from "@/features/staff/components/StaffTable";
import { listStaff } from "@/features/staff/queries";
import { getProfile } from "@/lib/auth";

export default async function SchoolDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [school, profile] = await Promise.all([getSchool(id), getProfile()]);
  if (!school || !profile) notFound();
  const staff = await listStaff(school.id);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={school.name} subtitle={`Link codes start with ${school.link_code_prefix}.`} backHref="/super-admin/dashboard" />
      <InviteStaffForm schoolId={school.id} defaultRole="admin" />
      <StaffTable staff={staff} currentUserId={profile.id} canChangeStatus={false} />
      <SuspensionForm schoolId={school.id} readOnlyFrom={school.read_only_from} today={sastToday(new Date())} />
    </div>
  );
}
