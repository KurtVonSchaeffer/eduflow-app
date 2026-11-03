import type { ReactNode } from "react";
import { AdminShell } from "@/components/shell/admin-shell";
import { adminNav, withBadge } from "@/components/shell/nav-items";
import { countAwaitingReview } from "@/features/notifications/nav-badges";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("admin");
  const [school, awaitingReview] = await Promise.all([
    profile.school_id ? getSchool(profile.school_id) : null,
    countAwaitingReview(),
  ]);
  return (
    <AdminShell nav={withBadge(adminNav, "/admin/incidents", awaitingReview)} schoolName={school?.name ?? "Your school"} userName={profile.full_name}>
      {children}
    </AdminShell>
  );
}
