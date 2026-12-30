"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { isActive, navIcons, type NavItem } from "./nav-types";
import { useT } from "@/lib/i18n/client";

/** Floating pill navigation for phones (parent and teacher portals). */
export function BottomNav({ items }: { items: NavItem[] }) {
  const t = useT();
  const pathname = usePathname();
  const iconsOnly = items.length > 5; // no room for the current item's label on a phone
  return (
    <nav aria-label={t("Primary")} className="fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] z-40 flex justify-center px-4 md:hidden">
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
                  active ? "bg-ink text-white" : "text-ink hover:bg-surface-muted",
                  active && !iconsOnly ? "px-5 max-[379px]:w-12 max-[379px]:px-0" : "w-12",
                )}
              >
                <Icon aria-hidden className="size-5 shrink-0" />
                {/* Below 380px only icons fit (up to five items); the label stays for screen readers. */}
                <span className={active && !iconsOnly ? "text-sm font-semibold whitespace-nowrap max-[379px]:sr-only" : "sr-only"}>{label}</span>
                {!!badge && <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-rose-ink" aria-hidden />}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
