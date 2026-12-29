import type { ReactNode } from "react";
import { MobileShell } from "@/components/shell/mobile-shell";
import { messagesNavItem, parentNav } from "@/components/shell/nav-items";
import { getMessagesNav } from "@/features/messages/queries";
import { ViewOnlyNotice } from "@/features/schools/components/ViewOnlyNotice";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";

export default async function ParentLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("parent");
  const [messages, school] = await Promise.all([getMessagesNav(), profile.school_id ? getSchool(profile.school_id) : null]);
  const [home, ...rest] = parentNav;
  const nav = messages.show ? [home, messagesNavItem("parent", messages.unread), ...rest] : parentNav;
  return (
    <MobileShell nav={nav} userName={profile.full_name} roleLabel="Parent">
      <ViewOnlyNotice readOnlyFrom={school?.read_only_from ?? null} audience="parent" />
      {children}
    </MobileShell>
  );
}
