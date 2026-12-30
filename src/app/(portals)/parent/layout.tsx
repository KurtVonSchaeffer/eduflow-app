import type { ReactNode } from "react";
import { MobileShell } from "@/components/shell/mobile-shell";
import { messagesNavItem, parentNav } from "@/components/shell/nav-items";
import { getMessagesNav } from "@/features/messages/queries";
import { ViewOnlyNotice } from "@/features/schools/components/ViewOnlyNotice";
import { getSchool } from "@/features/schools/queries";
import { requireRole } from "@/lib/auth";
import { translatorOf } from "@/lib/i18n";
import { LanguageProvider } from "@/lib/i18n/client";

export default async function ParentLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("parent");
  const t = translatorOf(profile);
  const [messages, school] = await Promise.all([getMessagesNav(), profile.school_id ? getSchool(profile.school_id) : null]);
  const [home, ...rest] = parentNav;
  const items = messages.show ? [home, messagesNavItem("parent", messages.unread), ...rest] : parentNav;
  const nav = items.map((item) => ({ ...item, label: t.message(item.label) }));
  return (
    <LanguageProvider language={t.language}>
      <MobileShell nav={nav} userName={profile.full_name} roleLabel={t("Parent")}>
        <ViewOnlyNotice readOnlyFrom={school?.read_only_from ?? null} audience="parent" />
        {children}
      </MobileShell>
    </LanguageProvider>
  );
}
