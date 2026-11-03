"use client";

import * as RadixDialog from "@radix-ui/react-dialog";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { isActive, navIcons, type NavItem } from "./nav-types";

function NavList({ items, onNavigate }: { items: NavItem[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary">
      <ul className="flex flex-col gap-1">
        {items.map(({ label, href, icon, badge, exact }) => {
          const Icon = navIcons[icon];
          const active = isActive(pathname, href, exact);
          return (
            <li key={href}>
              <Link
                href={href}
                prefetch={false}
                onClick={onNavigate}
                aria-label={badge ? `${label} (${badge})` : undefined}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-full px-4 text-sm font-semibold transition",
                  active ? "bg-ink text-white" : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                <span className="truncate">{label}</span>
                {!!badge && (
                  <span className={cn("ml-auto rounded-full px-2 py-0.5 text-xs", active ? "bg-white text-ink" : "bg-sky-from text-sky-ink")}>
                    {badge}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Admin sidebar from `lg`; a slide-out drawer below. */
export function SideNav({ items, header, footer }: { items: NavItem[]; header: ReactNode; footer?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <aside className="fixed inset-y-4 left-4 z-30 hidden w-64 flex-col gap-6 rounded-hero bg-surface p-4 shadow-card lg:flex">
        <div className="px-2 pt-2">{header}</div>
        <div className="flex-1 overflow-y-auto">
          <NavList items={items} />
        </div>
        {footer}
      </aside>

      <RadixDialog.Root open={open} onOpenChange={setOpen}>
        <RadixDialog.Trigger
          aria-label="Open menu"
          className="inline-flex size-11 items-center justify-center rounded-full bg-surface text-ink shadow-card lg:hidden"
        >
          <Menu aria-hidden className="size-5" />
        </RadixDialog.Trigger>
        <RadixDialog.Portal>
          <RadixDialog.Overlay className="anim-overlay fixed inset-0 z-50 bg-ink/30 backdrop-blur-sm lg:hidden" />
          <RadixDialog.Content className="anim-drawer fixed inset-y-0 left-0 z-50 flex w-[min(20rem,85vw)] flex-col gap-6 rounded-r-hero bg-surface p-4 shadow-float lg:hidden">
            <RadixDialog.Title className="sr-only">Menu</RadixDialog.Title>
            <RadixDialog.Description className="sr-only">Site navigation</RadixDialog.Description>
            <div className="flex items-center justify-between gap-2 px-2 pt-2">
              {header}
              <RadixDialog.Close aria-label="Close menu" className="inline-flex size-11 items-center justify-center rounded-full hover:bg-surface-muted">
                <X aria-hidden className="size-5" />
              </RadixDialog.Close>
            </div>
            <div className="flex-1 overflow-y-auto">
              <NavList items={items} onNavigate={() => setOpen(false)} />
            </div>
            {footer}
          </RadixDialog.Content>
        </RadixDialog.Portal>
      </RadixDialog.Root>
    </>
  );
}
