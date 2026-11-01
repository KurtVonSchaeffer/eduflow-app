import type { ReactNode } from "react";
import { MobileShell } from "@/components/shell/mobile-shell";
import { gradeHeadNavItem, teacherNav } from "@/components/shell/nav-items";
import { listMyHeadedGrades } from "@/features/grade-views/queries";
import { requireRole } from "@/lib/auth";

export default async function TeacherLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("teacher");
  const headedGrades = await listMyHeadedGrades();
  const nav = headedGrades.length > 0 ? [...teacherNav, gradeHeadNavItem] : teacherNav;
  return (
    <MobileShell nav={nav} userName={profile.full_name} roleLabel="Teacher">
      {children}
    </MobileShell>
  );
}
