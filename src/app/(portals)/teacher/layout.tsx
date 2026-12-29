import type { ReactNode } from "react";
import { MobileShell } from "@/components/shell/mobile-shell";
import { gradeHeadNavItem, messagesNavItem, teacherNav, withBadge } from "@/components/shell/nav-items";
import { listMyHeadedGrades } from "@/features/grade-views/queries";
import { getMessagesNav } from "@/features/messages/queries";
import { countChangesRequested } from "@/features/notifications/nav-badges";
import { ViewOnlyNotice } from "@/features/schools/components/ViewOnlyNotice";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";

export default async function TeacherLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("teacher");
  const [headedGrades, changesRequested, messages, school] = await Promise.all([
    listMyHeadedGrades(),
    countChangesRequested(profile.id),
    getMessagesNav(),
    profile.school_id ? getSchool(profile.school_id) : null,
  ]);
  const base = [...teacherNav, ...(messages.show ? [messagesNavItem("teacher", messages.unread)] : []), ...(headedGrades.length > 0 ? [gradeHeadNavItem] : [])];
  const nav = withBadge(base, "/teacher/incidents", changesRequested);
  return (
    <MobileShell nav={nav} userName={profile.full_name} roleLabel="Teacher" settingsHref="/teacher/settings">
      <ViewOnlyNotice readOnlyFrom={school?.read_only_from ?? null} audience="staff" />
      {children}
    </MobileShell>
  );
}
