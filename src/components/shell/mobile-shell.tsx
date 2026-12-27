import { Settings } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "@/components/auth/auth-shell";
import { BottomNav } from "@/components/ui/bottom-nav";
import { IconButton } from "@/components/ui/icon-button";
import { NavRail } from "@/components/ui/nav-rail";
import type { NavItem } from "@/components/ui/nav-types";
import { SkipLink } from "@/components/ui/skip-link";
import { Greeting } from "./greeting";
import { SignOut } from "./sign-out";

/**
 * Phone-first shell for parents and teachers: greeting header, floating bottom nav, rail from md.
 * `settingsHref` adds a settings button to the header (teachers, whose bottom nav is full).
 */
export function MobileShell({
  nav,
  userName,
  roleLabel,
  settingsHref,
  children,
}: {
  nav: NavItem[];
  userName: string;
  roleLabel: string;
  settingsHref?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-canvas">
      <SkipLink />
      <header className="mx-auto flex print:hidden max-w-3xl items-center justify-between gap-3 px-4 pt-5 pb-2 md:max-w-none md:pr-8 md:pl-28">
        <Greeting userName={userName} roleLabel={roleLabel} />
        <div className="flex items-center gap-2">
          <Logo className="hidden md:inline-flex" />
          {settingsHref && <IconButton href={settingsHref} label="Settings" icon={Settings} />}
          <SignOut />
        </div>
      </header>
      <div className="print:hidden"><NavRail items={nav} /></div>
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-3xl focus:outline-none px-4 pt-4 pb-[calc(8rem+env(safe-area-inset-bottom,0px))] md:pb-12 md:pl-28 lg:max-w-4xl">{children}</main>
      <div className="print:hidden"><BottomNav items={nav} /></div>
    </div>
  );
}
