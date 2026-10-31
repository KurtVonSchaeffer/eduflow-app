import Link from "next/link";
import { notFound } from "next/navigation";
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
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-8">
      <Link href="/super-admin/dashboard" className="text-xs font-bold uppercase tracking-wider text-primary hover:underline">
        ← All schools
      </Link>
      <header>
        <h1 className="font-headline font-extrabold text-2xl text-on-surface tracking-tight">{school.name}</h1>
        <p className="text-sm text-on-surface-variant mt-1">Link codes start with {school.link_code_prefix}.</p>
      </header>
      <InviteStaffForm schoolId={school.id} defaultRole="admin" />
      <StaffTable staff={staff} currentUserId={profile.id} canChangeStatus={false} />
    </div>
  );
}
