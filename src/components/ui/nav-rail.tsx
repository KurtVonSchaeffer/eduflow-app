"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { isActive, navIcons, type NavItem } from "./nav-types";

/** Slim vertical navigation for parent and teacher portals from `md`. */
export function NavRail({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className="fixed top-24 left-4 z-30 hidden md:block">
      <ul className="flex flex-col gap-1 rounded-[2rem] bg-surface p-2 shadow-card">
        {items.map(({ label, href, icon, exact }) => {
          const Icon = navIcons[icon];
          const active = isActive(pathname, href, exact);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex w-16 flex-col items-center gap-1 rounded-3xl py-2.5 text-[11px] font-semibold transition",
                  active ? "bg-ink text-white" : "text-ink-muted hover:bg-surface-muted hover:text-ink",
                )}
              >
                <Icon aria-hidden className="size-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
