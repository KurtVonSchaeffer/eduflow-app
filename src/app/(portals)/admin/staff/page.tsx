import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/page-header";
import { listSchoolGradeOptions, listTeachers } from "@/features/classes/queries";
import { GradeHeadsEditor } from "@/features/grade-views/components/GradeHeadsEditor";
import { listGradeHeads } from "@/features/grade-views/queries";
import { InviteStaffForm } from "@/features/staff/components/InviteStaffForm";
import { StaffTable } from "@/features/staff/components/StaffTable";
import { listStaff } from "@/features/staff/queries";
import { getProfile } from "@/lib/auth";

export default async function AdminStaffPage() {
  const profile = await getProfile();
  if (!profile?.school_id) redirect("/auth/login?error=inactive");
  const [staff, heads, teachers, gradeOptions] = await Promise.all([
    listStaff(profile.school_id),
    listGradeHeads(),
    listTeachers(),
    listSchoolGradeOptions(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="Staff" subtitle="Staff accounts are invitation-only." />
      <InviteStaffForm />
      <StaffTable staff={staff} currentUserId={profile.id} canChangeStatus />
      <GradeHeadsEditor heads={heads} teachers={teachers} gradeOptions={gradeOptions} />
    </div>
  );
}
