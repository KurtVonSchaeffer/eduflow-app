import type { ReactNode } from "react";
import { MobileShell } from "@/components/shell/mobile-shell";
import { gradeHeadNavItem, teacherNav, withBadge } from "@/components/shell/nav-items";
import { listMyHeadedGrades } from "@/features/grade-views/queries";
import { countChangesRequested } from "@/features/notifications/nav-badges";
import { requireRole } from "@/lib/auth";

export default async function TeacherLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("teacher");
  const [headedGrades, changesRequested] = await Promise.all([listMyHeadedGrades(), countChangesRequested(profile.id)]);
  const base = headedGrades.length > 0 ? [...teacherNav, gradeHeadNavItem] : teacherNav;
  const nav = withBadge(base, "/teacher/incidents", changesRequested);
  return (
    <MobileShell nav={nav} userName={profile.full_name} roleLabel="Teacher" settingsHref="/teacher/settings">
      {children}
    </MobileShell>
  );
}
