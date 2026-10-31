"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { isActive, navIcons, type NavItem } from "./nav-types";

/** Floating pill navigation for phones (parent and teacher portals). */
export function BottomNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-40 flex justify-center px-4 md:hidden">
      <ul className="flex items-center gap-1 rounded-full bg-surface/95 p-1.5 shadow-float backdrop-blur">
        {items.map(({ label, href, icon, badge, exact }) => {
          const Icon = navIcons[icon];
          const active = isActive(pathname, href, exact);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-12 items-center justify-center gap-2 rounded-full transition-[background-color,color] duration-200",
                  active ? "bg-ink px-5 text-white" : "w-12 text-ink hover:bg-surface-muted",
                )}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                <span className={active ? "text-sm font-semibold" : "sr-only"}>{label}</span>
                {!!badge && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-rose-ink" aria-hidden />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
