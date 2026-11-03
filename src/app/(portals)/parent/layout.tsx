import type { ReactNode } from "react";
import { MobileShell } from "@/components/shell/mobile-shell";
import { parentNav } from "@/components/shell/nav-items";
import { requireRole } from "@/lib/auth";

export default async function ParentLayout({ children }: Readonly<{ children: ReactNode }>) {
  const profile = await requireRole("parent");
  return (
    <MobileShell nav={parentNav} userName={profile.full_name} roleLabel="Parent">
      {children}
    </MobileShell>
  );
}
