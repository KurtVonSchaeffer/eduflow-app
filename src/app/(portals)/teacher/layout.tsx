import type { ReactNode } from "react";
import { MobileShell } from "@/components/shell/mobile-shell";
import { gradeHeadNavItem, messagesNavItem, teacherNav, withBadge } from "@/components/shell/nav-items";
import { listMyHeadedGrades } from "@/features/grade-views/queries";
import { countUnreadMessages, isDirectContactOn } from "@/features/messages/queries";
import { countChangesRequested } from "@/features/notifications/nav-badges";
import { requireRole } from "@/lib/auth";

export default async function TeacherLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("teacher");
  const [headedGrades, changesRequested, contactOn, unread] = await Promise.all([
    listMyHeadedGrades(),
    countChangesRequested(profile.id),
    isDirectContactOn(),
    countUnreadMessages("teacher"),
  ]);
  const base = [...teacherNav, ...(contactOn ? [messagesNavItem("teacher", unread)] : []), ...(headedGrades.length > 0 ? [gradeHeadNavItem] : [])];
  const nav = withBadge(base, "/teacher/incidents", changesRequested);
  return (
    <MobileShell nav={nav} userName={profile.full_name} roleLabel="Teacher" settingsHref="/teacher/settings">
      {children}
    </MobileShell>
  );
}
