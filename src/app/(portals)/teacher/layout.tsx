import type { ReactNode } from "react";
import { MobileShell } from "@/components/shell/mobile-shell";
import { teacherNav } from "@/components/shell/nav-items";
import { requireRole } from "@/lib/auth";

export default async function TeacherLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("teacher");
  return (
    <MobileShell nav={teacherNav} userName={profile.full_name} roleLabel="Teacher">
      {children}
    </MobileShell>
  );
}
