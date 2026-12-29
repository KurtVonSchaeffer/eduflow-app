import type { ReactNode } from "react";
import { AdminShell } from "@/components/shell/admin-shell";
import { adminNav, withBadge } from "@/components/shell/nav-items";
import { countAwaitingReview, countDeletionRequests } from "@/features/notifications/nav-badges";
import { ViewOnlyNotice } from "@/features/schools/components/ViewOnlyNotice";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";

export default async function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("admin");
  const [school, awaitingReview, deletionRequests] = await Promise.all([
    profile.school_id ? getSchool(profile.school_id) : null,
    countAwaitingReview(),
    countDeletionRequests(),
  ]);
  const nav = withBadge(withBadge(adminNav, "/admin/incidents", awaitingReview), "/admin/privacy", deletionRequests);
  return (
    <AdminShell nav={nav} schoolName={school?.name ?? "Your school"} userName={profile.full_name}>
      <ViewOnlyNotice readOnlyFrom={school?.read_only_from ?? null} audience="staff" />
      {children}
    </AdminShell>
  );
}
