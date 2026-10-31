import type { ReactNode } from "react";
import { AdminShell } from "@/components/shell/admin-shell";
import { adminNav } from "@/components/shell/nav-items";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("admin");
  const school = profile.school_id ? await getSchool(profile.school_id) : null;
  return (
    <AdminShell nav={adminNav} schoolName={school?.name ?? "Your school"} userName={profile.full_name}>
      {children}
    </AdminShell>
  );
}
