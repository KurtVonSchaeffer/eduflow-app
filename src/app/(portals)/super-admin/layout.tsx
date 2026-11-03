import type { ReactNode } from "react";
import { AdminShell } from "@/components/shell/admin-shell";
import { superAdminNav } from "@/components/shell/nav-items";
import { countNewDemoRequests } from "@/features/demo-requests/queries";
import { requireRole } from "@/lib/auth";

export default async function SuperAdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("super_admin");
  const newRequests = await countNewDemoRequests();
  return (
    <AdminShell nav={superAdminNav(newRequests)} schoolName="Platform" userName={profile.full_name}>
      {children}
    </AdminShell>
  );
}
