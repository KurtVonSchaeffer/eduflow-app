import type { ReactNode } from "react";
import { MobileShell } from "@/components/shell/mobile-shell";
import { messagesNavItem, parentNav } from "@/components/shell/nav-items";
import { countUnreadMessages, isDirectContactOn } from "@/features/messages/queries";
import { requireRole } from "@/lib/auth";

export default async function ParentLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("parent");
  const [contactOn, unread] = await Promise.all([isDirectContactOn(), countUnreadMessages("parent")]);
  const [home, ...rest] = parentNav;
  const nav = contactOn ? [home, messagesNavItem("parent", unread), ...rest] : parentNav;
  return (
    <MobileShell nav={nav} userName={profile.full_name} roleLabel="Parent">
      {children}
    </MobileShell>
  );
}
