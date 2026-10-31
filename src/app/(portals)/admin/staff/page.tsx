import { redirect } from "next/navigation";
import { InviteStaffForm } from "@/features/staff/components/InviteStaffForm";
import { StaffTable } from "@/features/staff/components/StaffTable";
import { listStaff } from "@/features/staff/queries";
import { getProfile } from "@/lib/auth";

export default async function AdminStaffPage() {
  const profile = await getProfile();
  if (!profile?.school_id) redirect("/auth/login?error=inactive");
  const staff = await listStaff(profile.school_id);
  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">Staff</h1>
      <InviteStaffForm />
      <StaffTable staff={staff} currentUserId={profile.id} canChangeStatus />
    </div>
  );
}
