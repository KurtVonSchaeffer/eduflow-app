import type { ReactNode } from "react";
import { Logo } from "@/components/auth/auth-shell";
import { Avatar } from "@/components/ui/avatar";
import type { NavItem } from "@/components/ui/nav-types";
import { SideNav } from "@/components/ui/side-nav";
import { SkipLink } from "@/components/ui/skip-link";
import { SignOut } from "./sign-out";

/**
 * Desk-first shell for admins and the super-admin: sidebar (drawer below lg) and a top bar.
 * SideNav sits in the header: its aside is fixed (so the header must not use backdrop-filter,
 * which would become its containing block) and its drawer trigger flows inline on small screens.
 */
export function AdminShell({ nav, schoolName, userName, children }: { nav: NavItem[]; schoolName: string; userName: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas">
      <SkipLink />
      <div className="lg:pl-72 print:pl-0">
        <header className="sticky top-0 z-20 flex print:hidden items-center gap-3 bg-canvas/95 px-4 py-4 sm:px-8">
          <SideNav
            items={nav}
            header={
              <div className="flex min-w-0 flex-col gap-1">
                <Logo />
                <p className="truncate pl-11 text-xs font-medium text-ink-muted" title={schoolName}>
                  {schoolName}
                </p>
              </div>
            }
            footer={<SignOut withLabel />}
          />
          <p className="min-w-0 flex-1 truncate font-headline text-sm font-bold text-ink lg:hidden" title={schoolName}>
            {schoolName}
          </p>
          <div className="ml-auto flex min-w-0 items-center gap-3">
            <span className="hidden truncate text-sm font-semibold text-ink sm:inline">{userName}</span>
            <Avatar name={userName} labelled />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl focus:outline-none px-4 pt-2 pb-16 sm:px-8">{children}</main>
      </div>
    </div>
  );
}
